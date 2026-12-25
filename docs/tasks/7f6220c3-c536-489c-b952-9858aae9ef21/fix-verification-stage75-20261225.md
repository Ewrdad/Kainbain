# Stage 75 verification — "Cant see settings in the Ui" + branch sync

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` (fresh, this stage, run twice).
- `git rev-list --left-right --count origin/main...HEAD` → `0 94`
  (0 behind main — no merge needed; 94 ahead with this task's commits).
- `git merge-tree --write-tree origin/main HEAD` → exit 0,
  no conflicted files (conflict-free).

## Settings visibility — fresh live audit this stage

Live serves this branch's frontend (`ewrdad/kainbain-frontend:1.0.0-stage74`,
bundle `index-CDh4JQkt.js`, verified by fetching the served bundle and
confirming the `header-settings-button`, `observability-settings-button`,
and `system-settings-project-settings-button` testids are present).
`index.html` is served `Cache-Control: no-store`, so a reload always
gets the current shell; the push service worker installs no fetch
handler and never caches the app shell.

Fresh headless-Chromium screenshots this stage (in `stage75-proof/`,
each inspected visually), desktop 1440×900 and phone 390×844:

- Board: pinned header `⚙ SETTINGS` button + tab-row `SETTINGS` +
  `Docs Repo Off` pill + labelled `MENU` — visible at both widths
  (`kb75-desktop.png`, `kb75-phone.png`).
- Project Settings (`#/settings`): header SETTINGS active; the
  Separate Docs Repository fields (URL + local path) are on the
  default Project tab at both widths (`kb75-settings.png`,
  `kb75-settings-phone.png`).
- Observability / compact mobile monitor (`#/observability`, phone):
  `← Back` + `⚙ SETTINGS` in the monitor header (`kb75-observability.png`).
- System Settings (`#/system-settings`, phone): header carries the
  labelled `⚙ PROJECT SETTINGS` button (`kb75-system-settings.png`).
- Task full page (`#/tasks/<id>`): header SETTINGS at both widths
  (`kb75-task.png`).
- Phone task inspector overlay (real CDP click on a board card,
  390px): inspector header carries the labelled `⚙ SETTINGS` button;
  bounding-box probe reports it visible (103×44 at 175,16), and
  clicking the header Settings button navigates to `#/settings`
  (inspected screenshot `kb75-inspector.png`).
- Also screenshot-checked at 390px this stage: docs, explorer,
  retrospective, accessibility, login — all show the labelled
  SETTINGS tab/pinned button (global header is only hidden for
  observability/system-settings, both of which carry their own
  labelled Settings buttons, above).

## Tests

- Focused vitest (Header, TabNavigator, SystemSettingsContent,
  ProjectSettings, ObservabilityDashboard, MobileMonitorView,
  TaskDetailOverlay, ErrorBoundary): **321 tests passed** (8 files).

## Note for the human reviewer

If a long-open tab still shows no Settings, hard-reload once
(`index.html` is `no-store`, so the fresh bundle is fetched); tabs
running the current build also auto-reload when the served bundle
changes (stale-bundle watchdog, stage 64).
