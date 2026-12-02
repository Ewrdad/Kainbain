# Locked spec — hidden-task-files hint (Step 2) + reconciliation (Step 1)

## Step 1 reconciliation outcome

Verified live in this checkout before editing:

- The hint UI **already exists** in both empty-state branches of
  `frontend/src/components/tasks/TaskReviewPage.jsx` (introduced via merge
  `ffc8f419`, task `kb/7f6220c3-...`, not by this task):
  - Fully-empty branch (`!hasReviewFiles && !hasReports`, ~L575-591):
    testid `filtered-task-files-hint` on the lead line plus a
    "N task file(s) hidden from this view." sub-line.
  - Files-tab empty branch (`!hasReviewFiles`, reports present, ~L613-635):
    testid `filtered-task-files-hint` with
    "N task file(s) hidden — see the Reports tab." plus the existing
    "Review the stage reports instead →" navigation button.
- API already supplies `filteredTaskFilesCount` on all payload paths
  (`api/reviewAssembly.js:231,271,511`); no backend work needed.
- Existing tests cover the fully-empty branch (count 3, no reports) and the
  generic control (no count), but **not** the brief's acceptance case:
  `files: []`, `filteredTaskFilesCount: 2`, populated reports.
- Wart (as predicted by the plan): the fully-empty branch requires
  `!hasReports` yet its lead line says "task files are shown in Reports" —
  pointing at a Reports tab that does not exist in that state.
- Files-tab hint says "hidden — see the Reports tab" where the brief's
  acceptance phrasing is "hidden from this view - see REPORTS".

Remaining work: copy polish (2 lines) + the missing docs-only-with-reports
test + doc record. No toggle is added (survey decision).

## Step 2 locked copy/placement spec

Placement (per SURVEY q2): hint renders only when `filteredTaskFilesCount > 0`
AND `!hasReviewFiles` (i.e. the page would otherwise be blank); never
alongside code diffs. No toggle control (brief constraint). Reports
navigation reuses the existing button (per SURVEY q3).

| State | Lead line | Count line (`filtered-task-files-hint`) | Reports button |
|---|---|---|---|
| No files, no reports, count > 0 | "No reviewable code changes." | "N task file(s) hidden from this view." (testid on lead line, unchanged) | none (no Reports tab exists) |
| No files, reports present, count > 0 | "No reviewable code changes; task files are shown in Reports." | "N task file(s) hidden from this view — see the Reports tab." | "Review the stage reports instead →" (unchanged) |
| No files, count 0/absent | generic "Nothing to review yet …" (unchanged) | absent (unchanged) | unchanged |

Note: in the fully-empty branch the `filtered-task-files-hint` testid stays
on the lead line (existing placement); in the files-tab branch it stays on
the count line (existing placement).

## Unresolved survey conflict (for human ticket reviewer)

Brief records rq11 ("Files Changed stays blank for docs-only stages")
contradicting rq5 + r2q5 + r2q7 and this task's SURVEY.md Round 1
recommendations (q1 hint, q2 only-when-blank, q3 Reports link). Per the
brief, newer/explicit direction wins: the hint is implemented. SURVEY.md
`answers` is empty, so Recommended options were followed; if the reviewer
confirmed different answers, only this spec's copy needs revisiting.
