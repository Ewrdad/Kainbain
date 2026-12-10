import { git } from "../exec.js";
import { isValidCommitSha } from "../validation.js";

/***
 * MARK: convergeDivergedBranch
 * @description Converges a DIVERGED default branch (local ahead AND behind
 *   the remote) without touching any worktree: builds the merge with
 *   plumbing (`merge-tree --write-tree` + `commit-tree`), pushes the merge
 *   commit to the remote branch (a fast-forward, because the remote tip is
 *   one of its parents), and leaves the local ref alone — the caller then
 *   moves the ref to the refreshed tracking tip. This closes the dead end
 *   where a diverged local main made the pre-deploy tip sync skip
 *   (`local-ahead`) while a plain push of the ahead commits is rejected
 *   non-fast-forward, so deploy.sh's tip guard parked every retry forever.
 *   Never orphans work: a conflicting merge or a failed push returns
 *   `{ ok: false, skipped }` and nothing is reset or pushed.
 * @example await convergeDivergedBranch('/repo', { remote: 'origin', mainBranch: 'main', localSha: 'abc…', remoteSha: 'def…' }) => { ok: true, mergeSha: '123…', detail: '…' }
 * @param {string} projectCwd - Working directory for the commands.
 * @param {Object} opts
 * @param {string} opts.remote - Remote name.
 * @param {string} opts.mainBranch - Default branch name.
 * @param {string} opts.localSha - Local tip sha (ahead side).
 * @param {string} opts.remoteSha - Remote tip sha (behind side).
 * @param {number} [opts.timeout=60000] - Per-command timeout in ms.
 * @returns {Promise<{ok: boolean, skipped?: string, mergeSha?: string, detail: string}>}
 ***/
export async function convergeDivergedBranch(projectCwd, { remote, mainBranch, localSha, remoteSha, timeout = 60000 }) {
	const firstLine = (msg) => String(msg ?? "").split("\n")[0];
	const short = (sha) => (typeof sha === "string" && sha ? sha.slice(0, 7) : "unknown");
	if (!isValidCommitSha(localSha) || !isValidCommitSha(remoteSha)) {
		return { ok: false, skipped: "diverged-unmergeable", detail: "cannot converge: local/remote tip is not a commit sha" };
	}
	let treeSha = null;
	try {
		const { stdout } = await git(projectCwd, ["merge-tree", "--write-tree", localSha, remoteSha], { timeout });
		treeSha = String(stdout).trim().split("\n")[0] || null;
	} catch (e) {
		return {
			ok: false,
			skipped: "diverged-unmergeable",
			detail: `local '${mainBranch}' ${short(localSha)} and '${remote}/${mainBranch}' ${short(remoteSha)} do not auto-merge (${firstLine(e?.message)}) — nothing reset or pushed; resolve the divergence manually`,
		};
	}
	if (!isValidCommitSha(treeSha)) {
		return { ok: false, skipped: "diverged-unmergeable", detail: "merge-tree produced no tree — nothing reset or pushed" };
	}
	let mergeSha = null;
	try {
		const { stdout } = await git(projectCwd, [
			"-c", "user.name=KainBain Sync",
			"-c", "user.email=kainbain-sync@local",
			"commit-tree", treeSha,
			"-p", localSha,
			"-p", remoteSha,
			"-m", `Merge '${remote}/${mainBranch}' into '${mainBranch}' (pre-publish tip convergence)`,
		], { timeout });
		mergeSha = String(stdout).trim() || null;
	} catch (e) {
		return { ok: false, skipped: "merge-commit-failed", detail: `could not build the convergence merge: ${firstLine(e?.message)}` };
	}
	if (!isValidCommitSha(mergeSha)) {
		return { ok: false, skipped: "merge-commit-failed", detail: "commit-tree produced no sha" };
	}
	try {
		await git(projectCwd, ["push", remote, `${mergeSha}:refs/heads/${mainBranch}`], { timeout });
	} catch (e) {
		return {
			ok: false,
			skipped: "push-failed",
			detail: `could not land convergence merge ${short(mergeSha)} on '${remote}/${mainBranch}' (${firstLine(e?.message)}) — local commits are untouched; push manually once the remote accepts it`,
		};
	}
	return {
		ok: true,
		mergeSha,
		detail: `diverged '${mainBranch}' converged: merge ${short(mergeSha)} of '${remote}/${mainBranch}' ${short(remoteSha)} pushed to '${remote}/${mainBranch}' (fast-forward)`,
	};
}
