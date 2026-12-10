# Fix verification — "Cant see settings in the Ui" (stage 45, 2026-12-10)

## Stage goal

Make sure this task branch is up to date with main and is without merge
conflicts, and that the separate-docs-repo settings are visible in the UI
(especially on import/create and in project settings).

## What this stage did (observed)

- Branch sync: `git fetch origin main` brought nothing new —
  `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 60
  ahead**. `git ls-files -u | wc -l` → **0**, `git merge-tree --write-tree
  origin/main HEAD` → exit 0. No merge needed; the branch is conflict-free
  and current.
- Root cause re-confirmed: on `main`, `frontend/src/components/layout/Header.jsx`
  still collapses the docs-repo fields behind a disclosure button
  (`createAdvancedOpen` / `adoptAdvancedOpen`, `aria-expanded`), so a reviewer
  on the live build never opens it. On this branch the fields were already
  always-visible, but the dialog headings and the header/explorer pills still
  carried the hidden-advanced signal:
  - Dialogs headed the block "Advanced options: separate docs repo", which
    reads as collapsed/optional even when rendered.
  - The persistent pointers said "Docs On / Docs Off", which does not name
    what setting it is.
- Fix this stage (small, visibility-only):
  - [Header.jsx](/home/server/.kainbain/runner-work/kb-7f6220c3-c536-489c-b952-9858aae9ef21/frontend/src/components/layout/Header.jsx):
    both Create and Adopt headings are now "Separate Docs Repository
    (optional)" (matches the `DocsRepoFields` heading); the header pill now
    reads "Docs Repo On/Off" instead of "Docs On/Off".
  - [ProjectExplorer.jsx](/home/server/.kainbain/runner-work/kb-7f6220c3-c536-489c-b952-9858aae9ef21/frontend/src/components/explorer/ProjectExplorer.jsx):
    the FILES & REPO chip now reads "Docs Repo On/Off" to match the header.
  - Updated [Header.test.jsx](/home/server/.kainbain/runner-work/kb-7f6220c3-c536-489c-b952-9858aae9ef21/frontend/src/components/layout/Header.test.jsx)
    and [ProjectExplorer.test.jsx](/home/server/.kainbain/runner-work/kb-7f6220c3-c536-489c-b952-9858aae9ef21/frontend/src/components/explorer/ProjectExplorer.test.jsx)
    for the new labels (the two dialog headings now share one text, so the
    assertions use `getAllByText`).
- Verification (all observed this stage):
  - Focused docs-repo suites (Header, ProjectExplorer, ProjectSettings,
    PathsAndReposSection, ProjectBasicsSection, OnboardingEmptyState) →
    **6 files, 186 tests passed**.
  - Full frontend suite → **370 files, 5128 tests passed** (39.75s).
  - Fresh production build `npm run build --prefix frontend` → green
    (4.11s). Bundle `frontend/dist/assets/index-DqKBoyjT.js`:
    `Separate Docs Repository` ×15, `Docs Repo` ×3, `Advanced options:
    separate docs repo` ×0 — the confusing label is gone from the shipped
    bundle.

## Where to find it (after merge + deploy — plain navigation)

- Header: persistent `📚 Docs Repo On/Off` pill (once a project is selected)
  → Project Settings → Files & Repos
- FILES & REPO tab: `📚 Docs Repo On/Off` chip in header actions → same target
- Project Settings → Project tab (default): editable Separate Docs
  Repository block (URL + local path)
- Project Settings → Files & Repos tab: same block at the top with status
- Create/Adopt dialogs: "Separate Docs Repository (optional)" block visible
  without expanding anything, directly after Project Name / Project Directory
- Settings → Search: `separate`, `docs repo`, `stealth`
- First-run screen: `Stealth mode? …` hint; System Settings: green pointer
  banner to Project Settings → Files & Repos

Note: the live instance still serves the `main` build, where the setting
sits behind a collapsed "Advanced options" disclosure. The reviewer sees the
fixed always-visible UI only after this branch is merged and redeployed;
that step belongs to the merge stage, not this one.

## Branch state

- `origin/main...HEAD` = 0 behind / 60 ahead; merge-tree exit 0; unmerged
  paths 0 → conflict-free, ready for merge stage
- Working-tree change this stage: 2 product files + 2 test files + this
  report
