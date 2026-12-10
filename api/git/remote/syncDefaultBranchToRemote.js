import { git } from "../exec.js";
import { _assertValidBranchName, isValidRemoteName } from "../validation.js";
import { currentBranch, hasCommits, isGitRepository } from "../status.js";
import { defaultBranch } from "../branch.js";
import { getWorkingTreeStatus } from "../workingTreeStatus.js";
import { hasRemote } from "./hasRemote.js";
import { convergeDivergedBranch } from "./convergeDivergedBranch.js";

/***
 * MARK: syncDefaultBranchToRemote
 * @description Makes the local default branch (main/master) match the remote
 *   source of truth: fetches the remote, then hard-resets the local default
 *   ref to the remote tracking ref. Tracked modifications on the default
 *   branch are discarded by the reset — the remote is authoritative — while
 *   untracked files are left untouched (reset never deletes them; the
 *   clean-tree guard still reports genuinely precious untracked user files).
 *   Hard rule: a local ref that is purely AHEAD of the remote (unpushed
 *   commits — e.g. a just-landed merge whose push failed) is NEVER reset.
 *   Resetting it would orphan completed work and trap the task in a land-it,
 *   lose-it, land-it-again loop, so the sync skips loudly
 *   (`skipped: 'local-ahead'`) and the caller proceeds on the ahead line; a
 *   host-side push job is expected to publish the ahead commits shortly
 *   after. A DIVERGED ref (ahead AND behind) is instead converged safely:
 *   the remote tip is merged into the local tip via plumbing, the merge is
 *   pushed to the remote branch (fast-forward), and the local ref is then
 *   moved to the new tip — so HEAD ends on origin's tip and downstream tip
 *   guards (e.g. deploy.sh's) pass on the same run. A conflicting divergence
 *   or a failed push skips loudly without touching anything. Pure-local
 *   repositories, missing remotes/refs, and failed fetches resolve to a
 *   warn-only `{ synced: false, skipped }` — never a throw — so callers
 *   treat sync as best-effort freshness, not a gate.
 *   Never throws: every failure mode resolves to a skipped result with
 *   `detail` for audit logging.
 * @example await syncDefaultBranchToRemote('/repo') => { synced: true, mainBranch: 'main', before: 'abc', after: 'def' }
 * @param {string} projectCwd - Working directory for the command.
 * @param {Object} [opts]
 * @param {string} [opts.remote='origin'] - Remote name holding the truth.
 * @param {string} [opts.mainBranch] - Default branch to sync (resolved via defaultBranch() when omitted).
 * @param {number} [opts.timeout=60000] - Fetch command timeout in ms.
 * @returns {Promise<{synced: boolean, skipped: string|null, remote: string, mainBranch: string|null, before: string|null, after: string|null, ahead: number|null, behind: number|null, detail: string|null}>}
 ***/
export async function syncDefaultBranchToRemote(projectCwd, opts = {}) {
	const remote =
		typeof opts.remote === "string" && opts.remote.trim()
			? opts.remote.trim()
			: "origin";
	const timeout =
		typeof opts.timeout === "number" && opts.timeout > 0
			? opts.timeout
			: 60000;
	const done = (partial) => ({
		synced: false,
		skipped: null,
		remote,
		mainBranch: null,
		before: null,
		after: null,
		ahead: null,
		behind: null,
		detail: null,
		...partial,
	});
	try {
		if (!isValidRemoteName(remote)) {
			return done({ skipped: "bad-remote", detail: `invalid remote name '${remote}'` });
		}
		let repo = false;
		try {
			repo = await isGitRepository(projectCwd);
		} catch {
			repo = false;
		}
		if (!repo) return done({ skipped: "no-git" });
		let commits = false;
		try {
			commits = await hasCommits(projectCwd);
		} catch {
			commits = false;
		}
		if (!commits) return done({ skipped: "no-commits" });
		if (!(await hasRemote(projectCwd, remote))) {
			return done({ skipped: "no-remote" });
		}
		let mainBranch = null;
		if (typeof opts.mainBranch === "string" && opts.mainBranch.trim()) {
			mainBranch = opts.mainBranch.trim();
		} else {
			try {
				mainBranch = await defaultBranch(projectCwd);
			} catch {
				mainBranch = null;
			}
		}
		if (!mainBranch) return done({ skipped: "no-main" });
		try {
			_assertValidBranchName(mainBranch, "sync default branch");
		} catch (e) {
			return done({ skipped: "bad-branch", detail: e?.message || String(e) });
		}
		try {
			await git(projectCwd, ["fetch", remote], { timeout });
		} catch (e) {
			return done({
				mainBranch,
				skipped: "fetch-failed",
				detail: e?.message || String(e),
			});
		}
		const tracking = `${remote}/${mainBranch}`;
		let remoteSha = null;
		try {
			const { stdout } = await git(projectCwd, [
				"rev-parse",
				"--verify",
				tracking,
			]);
			remoteSha = stdout.trim() || null;
		} catch {
			remoteSha = null;
		}
		if (!remoteSha) {
			return done({
				mainBranch,
				skipped: "no-remote-ref",
				detail: `remote ref '${tracking}' does not exist`,
			});
		}
		let localSha = null;
		try {
			const { stdout } = await git(projectCwd, [
				"rev-parse",
				"--verify",
				mainBranch,
			]);
			localSha = stdout.trim() || null;
		} catch {
			localSha = null;
		}
		if (localSha === remoteSha) {
			// Same tip, but the checkout may still carry uncommitted tracked
			// modifications (operator edits with no new remote commits):
			// reset those away so the tree is clean for the next operation.
			// Untracked files survive the reset; the clean-tree guard still
			// reports genuinely precious ones loudly.
			let currentEq = null;
			try {
				currentEq = await currentBranch(projectCwd);
			} catch {
				currentEq = null;
			}
			if (currentEq === mainBranch) {
				let dirty = 0;
				try {
					dirty = (await getWorkingTreeStatus(projectCwd, {})).dirtyPaths.length;
				} catch {
					dirty = 0;
				}
				if (dirty > 0) {
					try {
						await git(projectCwd, ["reset", "--hard", tracking]);
					} catch (e) {
						return done({
							mainBranch,
							before: localSha,
							after: remoteSha,
							skipped: "ref-update-failed",
							detail: e?.message || String(e),
						});
					}
					return done({
						synced: true,
						skipped: null,
						mainBranch,
						before: localSha,
						after: remoteSha,
						ahead: 0,
						discardedPaths: dirty,
						detail: `discarded ${dirty} tracked path(s) on '${mainBranch}' (remote is authoritative; prior state in reflog)`,
					});
				}
			}
			return done({
				mainBranch,
				before: localSha,
				after: remoteSha,
				skipped: "already-in-sync",
			});
		}
		// Local-only commits ahead of the remote are counted for the audit
		// line (best-effort; a failed read is "unknown", never a sync
		// failure), alongside how far the remote has moved past the local
		// tip (behind). A purely ahead ref STOPS HERE: resetting it would
		// orphan completed work (e.g. a just-landed merge whose push
		// failed), trapping the task in a land-it, lose-it, land-it-again
		// loop. The caller proceeds on the ahead line and reports the skip
		// loudly. A DIVERGED ref (ahead AND behind) is different: neither a
		// reset (orphans the ahead commits) nor a plain push (rejected
		// non-fast-forward) can converge it, which used to dead-end the
		// pre-deploy tip sync and park deploy.sh's tip guard on every retry.
		// Converge it instead: merge the remote tip into the local tip via
		// plumbing, push the merge (a fast-forward for the remote), refresh
		// the tracking ref, and fall through to the shared ref move below so
		// HEAD ends exactly on the integration tip.
		let ahead = null;
		if (localSha) {
			try {
				const { stdout } = await git(projectCwd, [
					"rev-list",
					"--count",
					`${remoteSha}..${localSha}`,
				]);
				const n = Number.parseInt(String(stdout).trim(), 10);
				ahead = Number.isInteger(n) ? n : null;
			} catch {
				ahead = null;
			}
		} else {
			ahead = 0;
		}
		let behind = null;
		if (localSha) {
			try {
				const { stdout } = await git(projectCwd, [
					"rev-list",
					"--count",
					`${localSha}..${remoteSha}`,
				]);
				const n = Number.parseInt(String(stdout).trim(), 10);
				behind = Number.isInteger(n) ? n : null;
			} catch {
				behind = null;
			}
		} else {
			behind = 0;
		}
		let convergedDetail = null;
		if (
			typeof ahead === "number" &&
			ahead > 0 &&
			typeof behind === "number" &&
			behind > 0
		) {
			const conv = await convergeDivergedBranch(projectCwd, {
				remote,
				mainBranch,
				localSha,
				remoteSha,
				timeout,
			});
			if (!conv.ok) {
				return done({
					mainBranch,
					before: localSha,
					after: localSha,
					ahead,
					behind,
					skipped: conv.skipped,
					detail: conv.detail,
				});
			}
			convergedDetail = conv.detail;
			// Refresh the tracking ref so the ref move below lands on the
			// merge that was just pushed (or on whatever the remote holds
			// now if a concurrent push won the race).
			try {
				await git(projectCwd, ["fetch", remote, mainBranch], { timeout });
				const { stdout } = await git(projectCwd, [
					"rev-parse",
					"--verify",
					tracking,
				]);
				remoteSha = stdout.trim() || remoteSha;
			} catch {
				// Keep the pre-push remoteSha: the ref move below still
				// verifies the tracking ref itself.
			}
		}
		if (typeof ahead === "number" && ahead > 0 && !convergedDetail) {
			return done({
				mainBranch,
				before: localSha,
				after: localSha,
				ahead,
				behind,
				skipped: "local-ahead",
				detail: `local '${mainBranch}' is ${ahead} commit(s) ahead of '${remote}/${mainBranch}' — refusing to reset so unpushed work (e.g. a landed merge) is never orphaned; proceeding on the ahead line`,
			});
		}
		let current = null;
		try {
			current = await currentBranch(projectCwd);
		} catch {
			current = null;
		}
		// Tracked modifications discarded by the reset below (best-effort
		// count for the audit line; engine-ignored paths never count).
		let discardedPaths = null;
		if (current === mainBranch) {
			try {
				const { dirtyPaths } = await getWorkingTreeStatus(projectCwd, {});
				discardedPaths = dirtyPaths.length;
			} catch {
				discardedPaths = null;
			}
		}
		try {
			if (current === mainBranch) {
				await git(projectCwd, ["reset", "--hard", tracking]);
			} else if (!localSha) {
				await git(projectCwd, ["branch", mainBranch, tracking]);
			} else {
				// The default branch is not checked out here: move the ref
				// directly. Refused when another linked worktree holds the
				// checkout — that skips warn-only below instead of touching
				// a sibling tree.
				await git(projectCwd, ["branch", "-f", mainBranch, tracking]);
			}
		} catch (e) {
			return done({
				mainBranch,
				before: localSha,
				after: remoteSha,
				ahead,
				behind,
				skipped: "ref-update-failed",
				detail: e?.message || String(e),
			});
		}
		const discardedDetail =
			typeof discardedPaths === "number" && discardedPaths > 0
				? `discarded ${discardedPaths} tracked path(s) on '${mainBranch}' (remote is authoritative; prior state in reflog)`
				: null;
		return done({
			synced: true,
			skipped: null,
			mainBranch,
			before: localSha,
			after: remoteSha,
			ahead,
			behind,
			discardedPaths,
			detail: [convergedDetail, discardedDetail].filter(Boolean).join("; ") || null,
		});
	} catch (e) {
		return done({ skipped: "error", detail: e?.message || String(e) });
	}
}
