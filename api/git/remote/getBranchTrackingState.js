import { git } from "../exec.js";
import {
	isValidBranchName,
	isValidCommitSha,
	isValidRemoteName,
} from "../validation.js";
import { REMOTE_TRACKING_READ_TIMEOUT_MS } from "./remoteTrackingReadTimeout.js";

/***
 * MARK: getBranchTrackingState
 * @description Compares a local branch tip with its remote-tracking tip
 *   without moving anything: resolves both SHAs and counts each side's
 *   unique commits (`git rev-list --count`). A missing ref resolves to null
 *   (not an error): Runner-pushed work exists while the backend never
 *   created the branch, and unpushed work exists without any tracking ref.
 *   Never throws: missing refs, invalid names, null options, unreadable
 *   counts, corrupt SHAs, and timeouts all resolve to null SHAs and zero
 *   counts so callers fail closed to the local-only review.
 * @example await getBranchTrackingState('/repo', 'kb/task-1') => { localSha: 'abc…', trackingSha: 'def…', remoteAhead: 1, localAhead: 0 }
 * @param {string} projectCwd - Working directory for the commands.
 * @param {string} branch - Local branch name to compare.
 * @param {Object} [opts]
 * @param {string} [opts.remote='origin'] - Remote owning the tracking ref.
 * @param {number} [opts.timeout=15000] - Per-command timeout in ms.
 * @returns {Promise<{localSha: string|null, trackingSha: string|null, remoteAhead: number, localAhead: number}>}
 ***/
export async function getBranchTrackingState(projectCwd, branch, opts = {}) {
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
	const empty = () => ({
		localSha: null,
		trackingSha: null,
		remoteAhead: 0,
		localAhead: 0,
	});
	try {
		if (!isValidBranchName(branch)) return empty();
		if (!isValidRemoteName(remote)) {
			return empty();
		}
		let localSha = null;
		try {
			const { stdout } = await git(
				projectCwd,
				["rev-parse", "--verify", `refs/heads/${branch}`],
				{ timeout },
			);
			localSha = String(stdout).trim() || null;
		} catch {
			localSha = null;
		}
		let trackingSha = null;
		try {
			const { stdout } = await git(
				projectCwd,
				["rev-parse", "--verify", `refs/remotes/${remote}/${branch}`],
				{ timeout },
			);
			trackingSha = String(stdout).trim() || null;
		} catch {
			trackingSha = null;
		}
		if (!localSha || !trackingSha || localSha === trackingSha) {
			return { ...empty(), localSha, trackingSha };
		}
		// Re-validate before interpolating into `rev-list <sha>..<sha>`: the
		// SHAs came from git's own output, but a corrupt or unexpected line
		// must degrade to zero counts, never become a flag-shaped argument.
		if (!isValidCommitSha(localSha) || !isValidCommitSha(trackingSha)) {
			return { ...empty(), localSha, trackingSha };
		}
		let remoteAhead = 0;
		try {
			const { stdout } = await git(
				projectCwd,
				["rev-list", "--count", `${localSha}..${trackingSha}`],
				{ timeout },
			);
			const n = Number.parseInt(String(stdout).trim(), 10);
			remoteAhead = Number.isInteger(n) && n >= 0 ? n : 0;
		} catch {
			remoteAhead = 0;
		}
		let localAhead = 0;
		try {
			const { stdout } = await git(
				projectCwd,
				["rev-list", "--count", `${trackingSha}..${localSha}`],
				{ timeout },
			);
			const n = Number.parseInt(String(stdout).trim(), 10);
			localAhead = Number.isInteger(n) && n >= 0 ? n : 0;
		} catch {
			localAhead = 0;
		}
		return { localSha, trackingSha, remoteAhead, localAhead };
	} catch {
		return empty();
	}
}
