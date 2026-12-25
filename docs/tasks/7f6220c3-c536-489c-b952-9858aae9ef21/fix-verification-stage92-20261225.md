# Branch sync + "Cant see settings in the Ui" verification — stage92, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` run fresh this stage (`origin/main@8e9e2c20`).
- `git rev-list --left-right --count HEAD...origin/main` → `114 0`
  (114 ahead with this task's commits, **0 behind**; merge-base is
  `origin/main` itself, `8e9e2c2062232d8efeff9de81783fb586b934a9d`).
- `git merge-tree --write-tree HEAD origin/main` → exit 0, no
  conflicted files.
- `git merge origin/main --no-edit` → "Already up to date." No merge
  needed and no product-code change was required this stage.

## Fresh live probe this stage (not reused from earlier stages)

Live app at `https://kainbain.home` serves bundle
`assets/index-BxPZCt8U.js` (`1.0.0-stage88`, frontend container
`ewrdad/kainbain-frontend:1.0.0-stage88`); `git diff fc0e3492..HEAD
-- frontend/src api runner shared` is empty, so HEAD product code is
identical to the deployed stage88 fix commit. The served shell
carries `Cache-Control: no-store` (verified via curl headers), and
`/sw.js` registers no fetch handler, so no service-worker cache can
pin an old shell.

Fresh Playwright probe (`stage92-proof/probe92-results.txt`, script
kept at `/tmp/probe92.mjs`):

- **24/24 checks pass** at 320/390/1440px: on first visit a labelled
  SETTINGS control is visible, inside the viewport and hittable; a
  real click on the pinned `header-settings-button` lands on
  `#/settings` with "Separate Docs Repository" and its URL label
  visible by default.
- **Returning-visit coverage (new this stage)**: the same tab/context
  was then reloaded — SETTINGS remains visible+hittable and the
  settings view still shows the Separate Docs Repository card. This
  exercises the persisted-storage path earlier fresh-context probes
  did not.
- Direct deep-link load of `/#/settings` (fresh context) also shows
  the Separate Docs Repository card at 320/1440px.
- Eyeballed this stage: `stage92-proof/returning-390.png` — green
  **SETTINGS** button pinned at the top, `SETTINGS` tab active, and
  the **SEPARATE DOCS REPOSITORY** card with its URL field directly
  under Project Details at 390px on the returning visit.

## Tests (fresh, this stage)

- Frontend focused vitest (Header, VersionMismatchBanner,
  ProjectSettings, ProjectBasicsSection, PathsAndReposSection,
  ProjectSettings.deepLink): **179 passed**, 0 failed.

## Note for the human reviewer

On a fresh load the labelled **SETTINGS** button is pinned in the
header at every width and route, and Project Settings shows the
Separate Docs Repository fields on the default Project tab. If a
long-lived tab still doesn't show it, that tab is running a
pre-watchdog bundle (before stage64) which cannot self-update —
hard-refresh (`Ctrl/Cmd+Shift+R`) or close/reopen the tab once; the
served shell is `no-store` so the reload lands on the current
bundle. Tabs on stage64-or-newer bundles auto-reload onto a changed
bundle via the app-root watchdog in [VersionMismatchBanner.jsx](/home/server/.kainbain/runner-work/kb-7f6220c3-c536-489c-b952-9858aae9ef21/frontend/src/components/layout/VersionMismatchBanner.jsx:196).

No product code changed this stage; only this verification record and
the stage92 proof screenshots/results.
