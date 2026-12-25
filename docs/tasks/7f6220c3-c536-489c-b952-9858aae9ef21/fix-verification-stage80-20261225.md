# Branch sync + "Cant see settings in the Ui" verification — stage80, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` (fresh, this stage).
- `git rev-list --left-right --count HEAD...origin/main` → `102 0`
  (0 behind `origin/main@8e9e2c20` — already up to date; 102 ahead with
  this task's commits).
- Trial `git merge --no-commit --no-ff origin/main` → "Already up to
  date." No merge conflicts possible.
- Working tree clean before this stage's docs commit.

## Where Settings is (direct answer to the human correction)

On every screen, top-right area of the header:

- a **SETTINGS tab** next to ORCHESTRATOR / FILES & REPO, and
- a pinned **⚙️ SETTINGS** button (`aria-label="Open Settings"`) beside
  the Docs Repo status pill and MENU button.

Clicking either lands on `#/settings`, whose default (landing) tab is
PROJECT SETTINGS. The **SEPARATE DOCS REPOSITORY** card is the first
card on that landing tab — its URL field is visible without scrolling
at phone and desktop widths (see
`stage80-proof/after-settings-click-390.png`).

The same fields appear by default (no "Advanced" disclosure to expand)
in both project dialogs, reached from the project dropdown
(`+ NEW PROJECT` / `+ ADD EXISTING PROJECT…`):

- `stage80-proof/dialog2-NEWPROJECT-390.png` — Create New Project:
  Separate Docs Repository URL + local path directly under Project Name.
- `stage80-proof/dialog2-ADDEXISTINGPROJECT-1440.png` — Add Existing
  Project: same fields directly under Project Directory.

## Fresh live probe this stage (not reused from prior stages)

Live deployment re-checked directly: `kainbain-frontend-1`
(`1.0.0-stage84`, serving `assets/index-C306Wtzo.js` at
`https://kainbain.home/` and `http://localhost:3100/`). Bundle
grep-verified to contain `Open Settings` and `Separate Docs
Repository`. HTML served `Cache-Control: no-store`.

Headless-Chromium probes (`scratch/probe80.mjs`, `probe82.mjs`,
`probe84.mjs`, `probe86.mjs`) against the live site:

- **40/40 route × width combos OK**: home, settings, system-settings,
  observability, explorer, docs, retrospective, accessibility, login,
  task-detail at 320/390/768/1440px — each has a labelled Settings
  control in-viewport and hittable (`elementFromPoint` at centre).
- **Width sweep 320→2560px (step 160) on home: no fails.**
- **Real task pages** (`5607d487…`, detail/review/survey at 390/1440):
  SETTINGS tab + pinned button hittable on all six.
- **Task inspector overlay @390px**: header buttons are covered by the
  overlay (expected), and the overlay's own `Open Project Settings`
  button is hittable (`stage80-proof/taskoverlay-390.png`).
- **Real-mouse click** on the pinned Settings button at 390px lands on
  `#/settings` with the Separate Docs Repository URL field in the
  first viewport.
- **Create + Add Existing dialogs @390/1440**: docs-repo URL input
  present and in-viewport with no click/expand required.

Screenshots eyeballed this stage are in `stage80-proof/`.

## Tests

Focused vitest (Header, ProjectSettings, PathsAndReposSection,
ProjectBasicsSection, ProjectMenu, TaskDetailOverlay,
SystemSettingsContent): **271 passed**, 0 failed.

## Verdict

Branch is current with `origin/main` with no conflicts, and Settings
(including the separate-docs-repo fields, on the settings landing tab
and by default in the create/import dialogs) is visible and clickable
in the live UI at phone, tablet and desktop widths on every route
checked, including real task pages and the phone task overlay.
No code change was needed this stage; docs/proof only.
