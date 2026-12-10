/***
 * MARK: Git remote helpers, one front door
 * @description One front door for the git remote command family in
 *   `api/git/remote/`: every helper is re-sent here under its own name, so
 *   callers (`api/git.js`, work modules, review assembly) import from one
 *   place and need no import changes. Implementation lives in one file per
 *   helper under `api/git/remote/` (one-function-per-file rule).
 ***/

export { hasRemote } from "./remote/hasRemote.js";
export { pushBranchIfRemote } from "./remote/pushBranchIfRemote.js";
export { fetchBranchBestEffort } from "./remote/fetchBranchBestEffort.js";
export { getBranchTrackingState } from "./remote/getBranchTrackingState.js";
export { syncDefaultBranchToRemote } from "./remote/syncDefaultBranchToRemote.js";
