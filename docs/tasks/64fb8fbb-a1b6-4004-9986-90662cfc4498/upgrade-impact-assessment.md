# Upgrade Impact Assessment — Submit-Time Feedback Validation (64fb8fbb)

Stage: docs-only review of the current branch (`kb/64fb8fbb-a1b6-4004-9986-90662cfc4498`)
vs `origin/main` (merge-base `c8b19df9`). Question: would existing installs
break on update? Method: read the full diff (58 files, 5835 insertions),
ran parity/fail-open probes against the new shared + adapter modules, and
checked stored-format, response-shape, and runtime-dependency surfaces.

## Verdict: no unintended upgrade breakage found

### 1. Stored format / migration — none
- No changes to `api/taskStore.js`, `api/projectStore.js`, `api/reviewStore.js`,
  migrations, `package.json`, or config/env keys (diff name-list grep clean).
- Validation runs only on submit; stored goal/feedback text is never mutated,
  backfilled, or re-validated on read. Legacy threads are never re-validated
  on approve (`advance` validates only the fresh `guidance`, and only when
  non-empty).
- New `feedbackWarnings` on task create/edit is additive and conditional
  (present only when the goal dangles); healthy creates/edits assert
  byte-identical responses with no `feedbackWarnings` key.

### 2. Sanitizer refactor — byte-identical (probed)
- `api/work/taskAssets.js` moved `sanitizeImageName`/`isAllowedImageExt`/
  `IMAGE_EXTENSIONS` to `shared/taskAssetRefs/` (browser-safe, no `path`)
  behind a re-export; all existing importers keep working unchanged.
- Probed shared vs old `path.extname`-based logic over 30+ edge cases
  (traversal, case/space drift, leading/trailing dots, NFKD, 120-char cap,
  non-strings): all OK, both for sanitizing and extension checks. Existing
  uploads/serves on upgraded installs resolve to identical stored names.

### 3. 422 on previously-200 endpoints — intended tightening, fail-open
- `POST /tasks/:id/reject`, `/advance` (guidance), `/follow-up`, `/steer`,
  review comment create/update/reply now answer 422
  (`FEEDBACK_VALIDATION_FAILED`, `missing[]` named, `imageOnly`) instead of
  minting dead refs. This is ACCEPTANCE (1)-(2), not collateral breakage.
- Fail-open verified by execution: `validateFeedbackForTask` never throws
  (null/undefined/non-string input, missing `projectCwd`/`taskId` all pass);
  empty guidance and resolved-only comment toggles skip validation (same
  400/200 as before — Fastify schema still runs first); task create/edit is
  warn-only; presence is disk OR task branch so branch-flap cannot refuse.
- Image-only bar (`MIN_FEEDBACK_PROSE_CHARS = 10`, whitespace excluded)
  applies only when image markup is present — short plain text still passes.

### 4. Frontend / runtime — no new deps, graceful degradation
- No dependency, Node-engine, or bundler changes; shared modules are
  UI-safe (no node builtins).
- `useFeedbackAssets` lists via the pre-existing `listTaskImages` endpoint;
  a failed listing degrades to `available: false` (pre-check skipped,
  server still guards), so a transient outage cannot wedge reviewers.
- `ReviewCommentComposer` gained optional `projectId`/`taskId` (default
  `null` = old behavior); all callers thread context additively.
- Stale-bundle (old frontend + new backend): submits still guarded by the
  server 422; failures surface as the usual error toast with the draft kept
  open — as documented in `docs/task-images.md` (rollout/rollback).
- Bonus fix (not a break): `useReview.addReply` previously referenced an
  undeclared `previous` in its catch block (ReferenceError on every reply
  failure); the change declares it.

### 5. Legacy backstop preserved
- Curation/warning code untouched except the sanitizer move; a new regression
  test pins the byte-identical `# Missing Task Assets` block for the exact
  cf4b6847 shape, and existing `promptCuration`/`promptLayout` suites stay
  green per the PR review.

## Conclusion
Existing installs upgrade in place with no migration, no config change, and
no unreadable stored state. The only changed contract is the intended 422
for invalid new feedback, guarded by fail-open, warn-only-on-create, and
never-revalidate-legacy rules. Rollback is a plain revert.

KAINBAIN_VERDICT: PASS
