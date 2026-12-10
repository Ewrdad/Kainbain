# PR review — hidden-task-files hint (hint only, no toggle)

Stage: review/integrate decision. Reviewer treated the change as guilty until proven working.

## What was reviewed

Branch diff `main...HEAD` (non-docs): `TaskReviewPage.jsx` empty-state branches now share
`HiddenTaskFilesHint` + `resolveHiddenTaskFilesCount` (both new, small, colocated); tests in
`TaskReviewPage.test.jsx`, `HiddenTaskFilesHint.test.jsx`, `resolveHiddenTaskFilesCount.test.js`.
Plus transitive dep patches (`cross-spawn`, `minimatch`, `ws`, `react-router`, `@fastify/websocket`)
documented in `DEP-AUDIT-RECOVERY.md` and cleared in `UPGRADE_SAFETY_REVIEW.md`.

## Checklist

- Achieves the goal: YES. When `filteredTaskFilesCount > 0` and no reviewable files, both
  empty-state branches render "N task file(s) hidden from this view( — see the Reports tab.)"
  with testid `filtered-task-files-hint` instead of the bare/generic copy. Verified by running
  the suites live this stage (see Evidence).
- Follows the plan: YES, with one benign deviation. `IMPLEMENTATION_PLAN.md` Step 4 said
  "empty-state block only"; the implementation extracted two tiny modules instead of inlining
  copy in both branches. This removes the pre-existing duplication between the two branches and
  passes the repo's one-function-per-file gate — easier to modify later, not harder.
- Minor SPEC note (not a failure): `SPEC.md` said the fully-empty branch keeps the testid on the
  lead line; the shared component puts it on the count line in both branches. Behavior is
  preserved (hint presence still detectable, tests updated), and placement is now consistent.
- No toggle: YES. Only `toggleFileViewed` (pre-existing per-file viewed state) matches "toggle";
  the hint adds no visibility toggle, and tests assert the Reports navigation button is the path
  to the hidden content. Survey decision rq5/r2q5 honoured.
- Code standards / best practices: YES. MARK JSDoc blocks on new modules, defensive resolver
  (missing/boolean/NaN/Infinity/negative/non-numeric → 0, numeric strings accepted, fractions
  floored), styling consistent with the existing `font-mono` empty-state treatment, existing
  `renderPage()` test pattern reused.
- Tech debt: none added; duplication between the two empty-state branches reduced.
- Docs updated: YES. `SPEC.md` (locked copy/placement matrix + rq11 conflict flag for human
  ticket reviewer), `IMPLEMENTATION_PLAN.md`, `SURVEY.md`, `UPGRADE_SAFETY_REVIEW.md`,
  `DEP-AUDIT-RECOVERY.md` all present and accurate.
- No API change: confirmed, `git diff main...HEAD -- 'api/*.js'` empty per upgrade-safety
  review; payload field `filteredTaskFilesCount` pre-exists.

## Evidence (run live this stage, not copied)

- `npm run test --prefix frontend -- TaskReviewPage` → 2 files, 60 passed.
- `npm run test --prefix frontend -- HiddenTaskFilesHint resolveHiddenTaskFilesCount` → 9 passed.
- Acceptance case covered: `files: []`, `filteredTaskFilesCount: 2`, 2 populated reports →
  hint renders, "Nothing to review yet" absent, Reports button navigates to `report-review-list`.

## Decision

Suitable to integrate. No further work required from this task; the rq11 conflict flag remains
with the human ticket reviewer as the brief requires.
