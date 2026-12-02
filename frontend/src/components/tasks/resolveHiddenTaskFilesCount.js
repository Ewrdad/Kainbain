/***
 * MARK: resolveHiddenTaskFilesCount
 * @description Reads how many task files the review API filtered out of the
 *   Files Changed view (docs/tasks/** is stripped by filterTaskFiles, so a
 *   docs-only stage would otherwise render a bare blank). Anything that is
 *   not a positive finite number resolves to 0, which keeps the page on the
 *   generic "Nothing to review yet" copy — the page never renders a garbage
 *   count and never crashes on a malformed payload.
 * @example resolveHiddenTaskFilesCount({ filteredTaskFilesCount: 2 }) => 2
 * @example resolveHiddenTaskFilesCount({ filteredTaskFilesCount: 'many' }) => 0
 * @param {Object} [counts] - Labelled count input.
 * @param {*} [counts.filteredTaskFilesCount] - Raw count from the review
 *   payload; numbers win, numeric strings are accepted, everything else
 *   (missing, booleans, NaN, Infinity, negatives) resolves to 0.
 * @returns {number} A safe non-negative integer count of hidden task files.
 ***/
export function resolveHiddenTaskFilesCount({ filteredTaskFilesCount } = {}) {
  if (typeof filteredTaskFilesCount === 'boolean') return 0;
  const asNumber = Number(filteredTaskFilesCount);
  if (!Number.isFinite(asNumber) || asNumber <= 0) return 0;
  return Math.floor(asNumber);
}
