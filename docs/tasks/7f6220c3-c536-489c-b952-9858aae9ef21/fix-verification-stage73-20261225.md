# Stage 73 verification — "Cant see settings in the Ui"

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 92`
  (0 behind origin/main; no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0
  (conflict-free).

## Fresh audit this stage (not a re-run of stage72's probe)

Re-probed the live deployment (`https://kainbain.home/` and
`http://localhost:3100/`, same container via the nginx-proxy vhost →
host :3100) with headless Chromium, real clicks and hit-testing, at
280/320/390/620/768/844-landscape/1440px across every route:
board, `#/settings`, `#/settings/files-repos`, observability,
system-settings (incl. popout shape), explorer, docs, retrospective,
accessibility, login, task inspector (phone + desktop), task detail
page, review page, survey page, glasses viewport (620×620), the
header MENU, the project-selector menu, and the Create New Project
dialog (desktop + phone). Every surface has a visible, hittable,
labelled Settings route (tab + pinned button, in-inspector button,
in-monitor buttons, System Settings → OPEN FILES & REPOS, explorer
Docs chip, MENU → Project Settings), and the Create dialog shows the
Separate Docs Repository URL + local-path fields by default
(`stage73-proof/` screenshots inspected).

## One remaining stranded surface found and fixed

`ErrorBoundary`'s fallback had no Settings route. On the two
headerless views (observability, system-settings) a crashed view
left only "Try to Recover" / "Reload Page" — no way to reach Project
Settings / the docs-repo fields.

- `frontend/src/components/common/ErrorBoundary.jsx`: fallback now
  carries a labelled `⚙️ Open Project Settings` link to
  `#/settings/files-repos` that also clears the latched boundary
  error so the new route renders.
- `frontend/src/components/common/ErrorBoundary.test.jsx`: new test
  pins the labelled link + href (failed before the fix, passes after).

## Tests

- Focused vitest (ErrorBoundary, Header, VersionMismatchBanner,
  TaskDetailOverlay, ObservabilityDashboard, MobileMonitorView,
  ProjectSettings, headerVisibility): **298 tests passed** (8 files).
- ESLint clean on both changed files.

## Redeploy (so live == branch again)

- Built `ewrdad/kainbain-frontend:1.0.0-stage73` from this branch
  (bundle `index-EpJX-YFW.js`, API range `>=1.0.0 <2.0.0` baked) and
  pointed the live compose frontend at it; `kainbain.home` and
  `:3100` both serve the new bundle (verified by curl + bundle grep
  for "Open Project Settings").
- Re-ran the full live probe against the new bundle: all routes
  show hittable labelled Settings at 390px and 1440px.

Professional-note: a tab still running a pre-stage64 bundle cannot
self-update (its code predates the watchdog) — one manual reload
picks up `index-EpJX-YFW.js`; tabs on stage64+ auto-reload via the
stale-bundle watchdog.
