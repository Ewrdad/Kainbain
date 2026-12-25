# Branch sync + "Cant see settings in the Ui" verification — stage81, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin --prune` run fresh this stage (exit 0, no changes).
- `git rev-list --left-right --count HEAD...origin/main` → `103 0`
  (103 ahead with this task's commits, **0 behind** `origin/main@8e9e2c20`
  — already up to date, no merge needed).
- `git merge-tree --write-tree HEAD origin/main` → exit 0, tree
  `c821d62750d99803b474d2a674d258eb17350d73`, no conflicted files.
- Working tree clean before this stage's proof files.

## Where Settings is (direct answer to the human correction)

On every screen, top-right area of the header:

- a **SETTINGS tab** next to ORCHESTRATOR / FILES & REPO, and
- a pinned **⚙️ SETTINGS** button (`aria-label="Open Settings"`,
  `data-testid="header-settings-button"` in
  `frontend/src/components/layout/Header.jsx`) beside the Docs Repo
  status pill and MENU button.

Clicking either lands on `#/settings`, whose default tab is PROJECT
SETTINGS. The **SEPARATE DOCS REPOSITORY** card is on that default tab
(heading visible in `stage81-proof/after-click-320.png`; URL input in
the first viewport at 390px and up).

## Fresh live probe this stage (not reused from prior stages)

Headless-Chromium probe (`/tmp/probe81.mjs`, results in
`stage81-proof/probe81-results.txt`) against the live deployment
(`https://kainbain.home/`, served bundle `index-C306Wtzo.js`,
frontend image `ewrdad/kainbain-frontend:1.0.0-stage84`):

- **40/40 route × width combos OK**: home, settings,
  settings/files-repos, system-settings, observability, docs,
  accessibility, explorer, retrospective, login at 320/390/768/1440px —
  each has a labelled Settings control in-viewport and hittable
  (`elementFromPoint` at centre). The two headerless views carry their
  own labelled button (system-settings: "Open Project Settings";
  observability: "Open Settings").
- **Real-mouse click** on the pinned Settings button at 320/390/768/
  1440px lands on `#/settings` with "Separate Docs Repository" present;
  the docs-repo URL input is in the first viewport at 390px and up
  (heading visible at 320px, input a short scroll below).
- Screenshots inspected visually this stage: `stage81-proof/home-390.png`
  (SETTINGS button + Docs Repo pill in the pinned header row),
  `stage81-proof/after-click-320.png` (settings page at 320px with the
  Separate Docs Repository card heading at the bottom).
- Served bundle grep-verified this stage: contains `Open Settings`
  (×2), `Separate Docs Repository` (×3), `header-settings-button`.
  No `frontend/` changes exist on this branch after stage74's commit,
  so the live `1.0.0-stage84` image serves exactly this branch's
  frontend code.

## Tests

Focused vitest (Header, ProjectSettings, PathsAndReposSection,
ProjectBasicsSection, VersionMismatchBanner): **168 passed**, 0 failed.

## Note for the human reviewer

If Settings still appears missing, the tab is almost certainly running
a pre-watchdog bundle from before the stage64 redeploys — hard-reload
`https://kainbain.home/` once. The stale-bundle watchdog reloads
long-lived tabs on newer bundles, but a tab opened before that watchdog
landed needs one manual reload. On a fresh load the labelled SETTINGS
button is in the header at every width and on every route checked.

## Verdict

Branch is current with `origin/main` with no conflicts, and Settings
(including the separate-docs-repo fields on the settings landing tab)
is visible and clickable in the live UI at 320–1440px on every route
checked. No code change was needed this stage; docs/proof only.
