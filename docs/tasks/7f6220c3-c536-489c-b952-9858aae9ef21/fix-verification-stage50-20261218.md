# Stage 50 — "Cant see settings in the Ui" (root cause found + deployed)

## Root cause (observed live this stage, before the fix)

Driving the live `:3100` UI in a real browser at several widths showed the
fields were present but the *word* "Settings" was not:

- At 1000px and 390px the primary tabs are icon-only (`hidden xl:inline`
  in `TabNavigator.jsx`): Settings was a bare ⚙️ glyph, third in the row,
  with no visible label and (because `display:none` drops it from the
  accessibility tree) no accessible name either.
  Before screenshots: `/tmp/kb-ui-proof/before-1000-board.png`,
  `before-390-board.png` (session-local).
- At 1280×577 the Settings landing tab put the Separate Docs Repository
  block below the fold (after Active Project + Project Name).
- The stage-49 "Project Settings" System-menu entry was committed but
  never deployed: live `:3100` still served the stage-48 image
  (`1.0.0-8767c36e`), so a reviewer opening the live UI could not see it.
  This is the recurring loop behind the repeated feedback.

## Fix (commit `e7f1447b`)

- `frontend/src/components/layout/TabNavigator.jsx` — tab labels now show
  from `lg` (1024px) instead of `xl`, and every tab button carries an
  `aria-label` at all widths.
- `frontend/src/components/layout/Header.jsx` — the System Menu trigger
  gains a visible "Menu" text label (keeps `aria-label="System Menu"`), so
  at narrow widths there is a named button opening the menu that holds
  Project Settings / System Settings.
- `frontend/src/components/settings/ProjectBasicsSection.jsx` — the
  Separate Docs Repository block now renders *before* the Project Name
  field on the landing Project tab, fully in the first viewport; same
  shared draft as Files & Repos.
- Focused tests (added first, observed failing pre-fix: 3 failures):
  TabNavigator naming/lg-labels, Header visible "Menu" text, and
  ProjectBasicsSection docs-block-before-Project-Name DOM order.
  After the fix: **160 focused tests pass** (TabNavigator, Header,
  ProjectBasicsSection, ProjectSettings, PathsAndReposSection).
  ESLint on changed files: 0 errors (2 pre-existing object-injection
  warnings on untouched Header lines).

## Deployed to live `:3100` (this stage)

- Built `ewrdad/kainbain-frontend:1.0.0-e7f1447b` from this branch HEAD,
  recreated only `kainbain-frontend-1` (network `kainbain_default`, alias
  `frontend`, `3100:80`, restart `unless-stopped`). Previous container
  renamed `kainbain-frontend-1-rollback-8767c36e` (stopped) for rollback.
- Live bundle `assets/index-wRUMFMV3.js` contains the new strings
  ("Separate Docs Repository", "Project Settings", "Stealth mode",
  "lg:inline").
- Real-browser proof against live `:3100` (screenshots in this folder):
  - `stage50-live-1100-board.png` — at 1100px the header shows labelled
    ORCHESTRATOR / FILES & REPO / **SETTINGS** / RETROSPECTIVE tabs, the
    "Docs Repo Off" pill, and a **MENU** button with visible text.
  - `stage50-live-settings-landing.png` — clicking SETTINGS lands on
    Project Settings with the **SEPARATE DOCS REPOSITORY OFF** block
    (URL + local-path inputs) directly under PROJECT DETAILS, in the
    first viewport; PROJECT NAME below it.
  - `stage50-live-menu-open.png` — the MENU dropdown now lists
    "Project Settings — Stealth mode: private repo for KainBain state…"
    (stage-49 entry, now actually live).
  - `stage50-live-390-settings.png` — at phone width the MENU button text
    and Docs Repo pill remain visible.

## Branch state

- Fetched `origin/main`: branch is 0 behind (see final check in the stage
  report); no merge conflicts.

## Where to find it (live now at :3100)

Hard-refresh the UI (app shell is `Cache-Control: no-store`) and look at:
the labelled SETTINGS tab (≥1024px) or the MENU button (all widths); the
Separate Docs Repository block is first on the Project Settings landing
tab, at the top of Files & Repos, in the Create/Adopt dialogs, and via
MENU → Project Settings.
