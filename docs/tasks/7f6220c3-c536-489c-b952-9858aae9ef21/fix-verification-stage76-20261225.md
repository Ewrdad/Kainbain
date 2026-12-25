# Stage 76 verification — "Cant see settings in the Ui" + branch sync

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 95`
  (0 behind main — no merge needed; 95 ahead with this task's commits).
- `git merge-tree --write-tree origin/main HEAD` → exit 0,
  no conflicted files (conflict-free).

## Settings visibility — fresh live audit this stage

Previous stages fixed one surface at a time (board header, phone
inspector, observability headers, ErrorBoundary, System Settings
header). This stage re-audited **every** route in a fresh headless
Chromium against the live deployment, before and after redeploying:

- Before redeploy (stage74 image): a probe of 9 routes × 5 widths
  (320/390/768/1024/1440px) found a visible labelled Settings control
  on all 45 combinations, and the task-detail / task-review /
  task-survey / login pages and the phone + desktop task inspector
  (`task-inspector-settings-button`, hittable, not covered) all show
  one too. Screenshots inspected visually (`stage76-proof/`).
- No code surface remained without a Settings route, so the remaining
  explanation for the repeated report is a long-lived tab still
  running a pre-fix bundle (the stage64 stale-bundle watchdog only
  exists in bundles that already contain it). Redeploying a fresh
  bundle is what forces those tabs to reload onto the fixed UI.

## Redeploy this stage

- Built the frontend from this branch's HEAD
  (`ewrdad/kainbain-frontend:1.0.0-stage76`, bundle
  `index-ealSVf82.js`, `VITE_BACKEND_API_RANGE=">=1.0.0 <2.0.0"` baked,
  same range as stage74) and deployed it to `kainbain-frontend-1`
  serving `https://kainbain.home/` (`KAINBAIN_FRONTEND_TAG=1.0.0-stage76`
  in `~/apps/kainbain/.env`). Backend unchanged and healthy.
- After redeploy: probe rerun — 45/45 route×width combinations report
  a visible Settings control; task pages + inspector re-probed with
  fresh screenshots in `stage76-proof/`.

## Tests

- Focused vitest (Header, TabNavigator, SystemSettingsContent,
  ProjectSettings, ObservabilityDashboard, MobileMonitorView,
  TaskDetailOverlay, ErrorBoundary): **321 tests passed** (8 files).

## Note for the human reviewer

Open `https://kainbain.home/` fresh (or hard-reload an old tab once):
the pinned header `⚙ SETTINGS` button and the `SETTINGS` tab are
visible at every width, and Project Settings shows the Separate Docs
Repository fields on the default Project tab.
