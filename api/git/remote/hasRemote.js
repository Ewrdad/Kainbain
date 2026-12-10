import { git } from "../exec.js";
import { isValidRemoteName } from "../validation.js";

/***
 * MARK: hasRemote
 * @description Whether the repository has a remote with the given name
 *   (default 'origin'). Exit-code driven and never throws for a missing
 *   remote: a pure-local repository simply reports false so callers can skip
 *   push entirely.
 * @example await hasRemote('/repo') => true
 * @example await hasRemote('/local-only-repo') => false
 * @param {string} projectCwd - Working directory for the command.
 * @param {string} [name='origin'] - Remote name to look up.
 * @returns {Promise<boolean>}
 ***/
export async function hasRemote(projectCwd, name = "origin") {
	const remote =
		typeof name === "string" && name.trim() ? name.trim() : "origin";
	if (!isValidRemoteName(remote)) {
		return false;
	}
	try {
		await git(projectCwd, ["remote", "get-url", remote]);
		return true;
	} catch {
		return false;
	}
}
