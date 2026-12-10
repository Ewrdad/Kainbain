import { git } from "../exec.js";
import { isValidRemoteName } from "../validation.js";

/***
 * MARK: REMOTE_TRACKING_READ_TIMEOUT_MS
 * @description Default timeout for the best-effort tracking-ref reads behind
 *   the review page (single-branch fetch, rev-parse, rev-list probes). Short
 *   on purpose: review is a user-facing GET and every git call holds the
 *   per-repo mutex, so a wedged fetch must fail fast into the local fallback
 *   instead of parking the page and every other git operation on the project.
 *   Callers that are not user-facing pass their own `timeout`.
 * @example REMOTE_TRACKING_READ_TIMEOUT_MS => 15000
 ***/
export const REMOTE_TRACKING_READ_TIMEOUT_MS = 15000;
