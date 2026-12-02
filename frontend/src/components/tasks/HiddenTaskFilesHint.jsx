/***
 * MARK: HiddenTaskFilesHint
 * @description One-line hint shown in place of a bare blank when the review
 *   API filtered task files out of the Files Changed view (docs-only or
 *   no-code stages). Hint only — there is deliberately no toggle to reveal
 *   the hidden files; the reviewer reaches that content through the existing
 *   Reports tab navigation owned by TaskReviewPage. Renders nothing when the
 *   count is not positive, so a malformed count fails safe to no hint.
 * @example <HiddenTaskFilesHint hiddenTaskFilesCount={2} reportsTabExists={true} />
 * @param {Object} [props]
 * @param {number} [props.hiddenTaskFilesCount] - Safe count from
 *   resolveHiddenTaskFilesCount; zero/negative/non-numeric renders nothing.
 * @param {boolean} [props.reportsTabExists] - Whether a Reports tab exists to
 *   point at; when false the hint omits the Reports pointer.
 * @returns {JSX.Element|null} The hint line, or null when there is nothing hidden.
 ***/
export function HiddenTaskFilesHint({ hiddenTaskFilesCount, reportsTabExists = false }) {
  if (!Number.isFinite(hiddenTaskFilesCount) || hiddenTaskFilesCount <= 0) return null;
  return (
    <p className="text-[11px]" data-testid="filtered-task-files-hint">
      {hiddenTaskFilesCount} task file(s) hidden from this view
      {reportsTabExists ? ' — see the Reports tab.' : '.'}
    </p>
  );
}
