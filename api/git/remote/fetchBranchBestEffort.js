import { git } from "../exec.js";
import { isValidBranchName, isValidRemoteName } from "../validation.js";
import { hasRemote } from "./hasRemote.js";
import { REMOTE_TRACKING_READ_TIMEOUT_MS } from "./remoteTrackingReadTimeout.js";

/***
 * MARK: fetchBranchBestEffort
 * @description Refreshes one branch's remote-tracking ref
 *   (`refs/remotes/<remote>/<branch>`) with an explicit refspec fetch, so a
 *   caller can read Runner-pushed commits without touching anything else.
 *   Updates tracking refs only: never moves `refs/heads/*`, never merges,
 *   never touches the worktree (no --prune: deleting tracking refs is beyond
 *   the minimal read-freshness exception). Never throws: missing remotes,
 *   invalid names, null options, fetch failures, and timeouts all resolve to
 *   a skipped result so user-facing GETs degrade to the local review instead
 *   of 500ing.
 * @example await fetchBranchBestEffort('/repo', 'kb/task-1') => { fetched: true, skipped: null, ... }
 * @param {string} projectCwd - Working directory for the command.
 * @param {string} branch - Branch whose tracking ref should refresh.
 * @param {Object} [opts]
 * @param {string} [opts.remote='origin'] - Remote name to fetch from.
 * @param {number} [opts.timeout=15000] - Fetch command timeout in ms. Short
 *   on purpose: review is a user-facing GET, so a wedged fetch must fail
 *   fast into the local fallback, not park the page.
 * @returns {Promise<{fetched: boolean, skipped: string|null, remote: string, branch: string, detail: string|null}>}
 ***/
export async function fetchBranchBestEffort(projectCwd, branch, opts = {}) {
	// Null-safe on purpose: this helper promises to never throw, so even a
	// `null` options bag degrades to defaults instead of a TypeError.
	const safeOpts = opts && typeof opts === "object" ? opts : {};
	const remote =
		typeof safeOpts.remote === "string" && safeOpts.remote.trim()
			? safeOpts.remote.trim()
			: "origin";
	const timeout =
		typeof safeOpts.timeout === "number" && safeOpts.timeout > 0
			? safeOpts.timeout
			: REMOTE_TRACKING_READ_TIMEOUT_MS;
	const branchLabel = (() => {
		try {
			return typeof branch === "string" ? branch : String(branch);
		} catch {
			return "<unprintable-branch>";
		}
	})();
	const done = (partial) => ({
		fetched: false,
		skipped: null,
		remote,
		branch: branchLabel,
		detail: null,
		...partial,
	});
	const failureDetail = (error) => {
		try {
			return error?.message || String(error);
		} catch {
			return "fetch failed with an unprintable error";
		}
	};
	try {
		if (!isValidBranchName(branch)) {
			return done({
				skipped: "bad-branch",
				detail: `invalid branch name '${branchLabel}'`,
			});
		}
		if (!isValidRemoteName(remote)) {
			return done({ skipped: "bad-remote", detail: `invalid remote name '${remote}'` });
		}
		if (!(await hasRemote(projectCwd, remote))) {
			return done({ skipped: "no-remote" });
		}
		// Explicit refspec, not `fetch <remote> <branch>`: the short form only
		// refreshes FETCH_HEAD when remote.origin.fetch is narrowed, while
		// the refspec always updates the tracking ref (R1 spike).
		await git(
			projectCwd,
			["fetch", remote, `refs/heads/${branch}:refs/remotes/${remote}/${branch}`],
			{ timeout },
		);
		return done({ fetched: true });
	} catch (e) {
		return done({ skipped: "fetch-failed", detail: failureDetail(e) });
	}
}
