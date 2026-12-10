import { git } from "../exec.js";
import { _assertValidBranchName } from "../validation.js";
import { hasRemote } from "./hasRemote.js";

/***
 * MARK: pushBranchIfRemote
 * @description Pushes the given branch to the remote, but only when a remote
 *   exists. Pure-local repositories resolve { pushed: false, skipped:
 *   'no-remote' } with zero push spawned. The first push uses `git push -u`
 *   so the branch tracks the remote; later pushes are plain. Push failures
 *   (auth, network, unreachable remote) reject with a GitError so the caller
 *   can log a warning and continue — a failed push must never fail a stage
 *   whose work already passed.
 * @example await pushBranchIfRemote('/repo', 'kb/task-1') => { pushed: true, skipped: null }
 * @param {string} projectCwd - Working directory for the command.
 * @param {string} branch - Branch to push.
 * @param {Object} [opts]
 * @param {string} [opts.remote='origin'] - Remote name to push to.
 * @param {boolean} [opts.setUpstream] - Force or skip `-u`; defaults to auto-detect (first push sets upstream).
 * @param {number} [opts.timeout=120000] - Push command timeout in ms.
 * @returns {Promise<{pushed: boolean, skipped: string|null}>}
 ***/
export async function pushBranchIfRemote(projectCwd, branch, opts = {}) {
	_assertValidBranchName(branch, "push");
	const remote =
		typeof opts.remote === "string" && opts.remote.trim()
			? opts.remote.trim()
			: "origin";
	if (!(await hasRemote(projectCwd, remote))) {
		return { pushed: false, skipped: "no-remote" };
	}
	let setUpstream = opts.setUpstream;
	if (typeof setUpstream !== "boolean") {
		try {
			await git(projectCwd, [
				"rev-parse",
				"--abbrev-ref",
				"--symbolic-full-name",
				`${branch}@{upstream}`,
			]);
			setUpstream = false;
		} catch {
			setUpstream = true;
		}
	}
	const args = setUpstream
		? ["push", "-u", remote, branch]
		: ["push", remote, branch];
	await git(projectCwd, args, { timeout: opts.timeout || 120000 });
	return { pushed: true, skipped: null };
}
