# Implementation Plan — hidden-task-files hint on docs-only reviews (hint only, no toggle)

## Goal

On docs-only / no-code reviews, the Files Changed area renders a bare blank because
`filterTaskFiles` strips `docs/tasks/**` by design. Replace that bare blank with a
prominent hint ("N task file(s) hidden from this view — see REPORTS") so a reviewer
understands the empty state. Hint only — no toggle to reveal the hidden files.

## Success Criteria

- When `filteredTaskFilesCount > 0` and there are no reviewable files, the review page
  shows the hidden-task-files hint instead of the generic "Nothing to review yet" copy.
- When `filteredTaskFilesCount` is 0/absent, the existing generic empty state is unchanged.
- No API change: the payload already carries `filteredTaskFilesCount` plus `reports`.
- No toggle control is added (survey decision; see Key Decisions).
- New frontend vitest case(s) pass; full `TaskReviewPage` suite stays green.

## Key Decisions (from brief + SURVEY.md)

- **Hint, not blank**: this task's `SURVEY.md` Round 1 q1 recommends showing a clear
  hint (e.g. "2 task file(s) hidden from this view — see Reports") over keeping the
  blank. The brief also cites prior rounds (rq5, r2q5) choosing hint-only.
- **Only when otherwise blank**: `SURVEY.md` q2 recommends the hint appear only when
  there is no code to show (not alongside code changes).
- **Link to Reports, but no toggle**: `SURVEY.md` q3 recommends a link/button to open
  Reports. That is navigation, not a visibility toggle, so it is compatible with the
  brief's "hint plus toggle was explicitly NOT selected → NO toggle" constraint. The
  page already has a "Review the stage reports instead →" button when reports exist;
  reuse it rather than adding new controls.
- **Conflict flag (rq11 vs rq5/r2q5/r2q7)**: the brief records rq11 selecting "Files
  Changed stays blank", contradicting newer/explicit direction. Newer/explicit wins:
  implement the hint and leave the conflict note in the task docs for the human ticket
  reviewer to confirm.
- **UX-only**: reuse `filteredTaskFilesCount` (`api/reviewAssembly.js:231,271,511`)
  and the existing `reports` payload; no backend work.

## Approach — make the change easy, then make the change

Research-first ordering: the two biggest unknowns come before any edit — (1) the hint
UI appears to already exist on this branch, so the first job is reconciliation, not
fresh implementation; (2) the parent-task research folder cited in the brief is absent
from this checkout, so the plan is grounded on the live code instead.

- **Make the change easy**: reconcile current code vs. the brief's acceptance copy,
  lock the exact copy/placement matrix, and build a reusable docs-only review fixture
  in the existing vitest harness.
- **Make the change**: adjust only the empty-state block(s) in
  `frontend/src/components/tasks/TaskReviewPage.jsx` to match the locked spec, then
  cover with tests.

## Steps

### Step 1 — Reconcile current state against the brief (research, no edits)

Ground facts already established in this checkout (verify again at implementation time):

- `frontend/src/components/tasks/TaskReviewPage.jsx:438-448` (fully-empty branch:
  `!hasReviewFiles && !hasReports`) already renders a `filtered-task-files-hint`
  testid with "No reviewable code changes; task files are shown in Reports." plus
  "N task file(s) hidden from this view."
- `TaskReviewPage.jsx:475-484` (Files-tab empty branch: `!hasReviewFiles`, reports
  present) already renders the hint "N task file(s) hidden — see the Reports tab."
  with the same testid, plus the "Review the stage reports instead →" button
  (`:486-492`).
- API already supplies `filteredTaskFilesCount` on all three payload paths
  (`api/reviewAssembly.js:231,271,511`), covered by `api/reviewAssembly.test.js`
  and `api/reviewAssembly.integration.test.js` (including "every change is a task
  file" → `files: []`, count 1).
- No frontend test covers the hint (no `filtered-task-files-hint` /
  `filteredTaskFilesCount` matches in `TaskReviewPage.test.jsx`).
- Parent research (`docs/tasks/278cd8c8-.../RESPONSE.md`, `TICKETS.md`,
  `GUIDE-cause3-docs-tasks-filter.md`) is absent from this checkout; treat the
  brief's snippet as the source of truth for cause-3.

Actions:

1. `git log --oneline -3 -- frontend/src/components/tasks/TaskReviewPage.jsx` and
   `git blame` on `:434-494` to confirm which task introduced the hint and whether
   this branch already contains the full ask.
2. Render-check the three states with the existing code (headless test runner or
   `npm run capture:screenshot`, not a long-lived server): (a) docs-only with
   reports (`files: []`, `filteredTaskFilesCount: 2`, 2 reports); (b) empty with
   nothing filtered (`files: []`, count 0/undefined, no reports); (c) normal review
   with files. Record actual vs. expected copy.
3. Flag the known inconsistency for the Step 2 decision: branch (a)'s sibling at
   `:434-450` requires `!hasReports` yet says "task files are shown in Reports" —
   decide the correct copy when files were filtered but no reports exist.

### Step 2 — Lock the copy/placement spec (decision, no edits)

Write the final spec into this task's docs before editing (one short paragraph or
table in the implementation report):

- Exact hint strings per branch, satisfying: count shown, "hidden from this view"
  phrasing per acceptance, Reports pointer only where reports exist (per q2/q3).
- Placement: hint renders only when `filteredTaskFilesCount > 0` AND no reviewable
  files (`!hasReviewFiles`); never alongside code diffs.
- Confirm: no toggle control; keep/reuse the existing Reports navigation button.

### Step 3 — Make the change easy: docs-only fixture in the existing harness

In `frontend/src/components/tasks/TaskReviewPage.test.jsx`, following the file's
established pattern (`api.getTaskReview.mockResolvedValue({...baseReview, ...})` +
`renderPage()` + `await waitFor(...)`):

- Add a `docsOnlyReview` override: `files: []`, `filteredTaskFilesCount: 2`,
  `reports: [<two minimal populated reports>]`, `branchSupported: true`.
- Keep `baseReview` untouched; the override spreads over it like the existing
  blocked-state tests do (`:183-188` pattern).

No new test infrastructure, no API mocks beyond `getTaskReview`.

### Step 4 — Make the change: empty-state block only

Scope: `frontend/src/components/tasks/TaskReviewPage.jsx` empty-state branches only
(brief cites `:434-482`; current file `:420-494` — re-verify line numbers at edit time):

- Files-tab empty branch (`!hasReviewFiles`, reports present): ensure the prominent
  hint renders per the Step 2 spec when `filteredTaskFilesCount > 0`, generic
  "Nothing to review yet" does not, and the Reports navigation button still shows.
- Fully-empty branch (`!hasReviewFiles && !hasReports`): apply the Step 2 decision
  for count > 0 with no reports (at minimum, do not point at a Reports tab that
  does not exist).
- Styling: prominent but consistent with the existing `font-mono` empty-state
  treatment; no new design system work.
- Explicit non-goals: no API change, no toggle, no changes to `filterTaskFiles`,
  `docsTasksIgnorePath`, or `isTaskFilePath`.

### Step 5 — Tests (colocated, run in the same step as the edit)

Add to `TaskReviewPage.test.jsx` (mocked `getTaskReview`, no network):

1. **Docs-only with reports**: `files: []`, `filteredTaskFilesCount: 2`, populated
   reports → `getByTestId('filtered-task-files-hint')` renders with the count;
   `queryByText(/Nothing to review yet/)` is null; Reports navigation is reachable.
2. **Control — nothing filtered**: `files: []`, no count, no reports → generic
   "Nothing to review yet" renders; hint testid absent.
3. **Control — count present without reports**: `files: []`, `filteredTaskFilesCount: 2`,
   `reports: []` → assert the Step 2 locked behavior for that branch.

### Step 6 — Documentation

- Record in this task's docs folder: the Step 2 locked spec, the Step 1
  reconciliation outcome (what pre-existed vs. what changed), and the unresolved
  survey conflict (rq11 vs. rq5/r2q5/r2q7 + this task's `SURVEY.md` Round 1
  recommendations) flagged for the human ticket reviewer.
- Note: this task's `SURVEY.md` shows Round 1 questions with an empty `answers`
  object — the plan follows the Recommended options; if the reviewer confirms
  different answers, only Step 2/4 copy needs revisiting.

### Step 7 — Acceptance verification

- `npm run test --prefix frontend -- TaskReviewPage` — new tests plus full file green.
- `npm run lint --prefix frontend` (or repo-named equivalent) if the edit touches
  shared lint surface; at minimum the frontend suite's built-in
  `check:duplicate-identifiers` gate must pass (it runs as part of `npm test`).
- Manual acceptance mirror: with a docs-only fixture (or the parent branch, whose
  `main...HEAD` diff lists only `docs/tasks/278cd8c8-.../` paths), confirm the
  review page shows the hint instead of the bare blank. Do not spawn long-lived
  background servers for this; use the headless runner/fixture path.

## Risks / Open Questions

- **SURVEY.md answers are empty** (`"answers": {}`): direction is taken from the
  Recommended options plus the brief's prior-round citations. If the human reviewer
  picked differently, revisit Step 2 only.
- **Hint may already fully satisfy acceptance**: Step 1 may conclude the remaining
  work is tests + copy polish only. That is a valid outcome — do not invent extra
  changes to fill the step; land the tests and the report.
- **No-reports + filtered-files copy** (`:434-450` saying "shown in Reports" when
  `hasReports` is false) needs the Step 2 decision; it is the one logic wart found.
- **Parent research folder missing** from this checkout: cause-3 grounding rests on
  the brief snippet + live code (`filterTaskFiles` at `api/reviewAssembly.js:164-169`,
  `docsTasksIgnorePath`, `isTaskFilePath`). No deeper backend research is needed for
  this UX-only change.
