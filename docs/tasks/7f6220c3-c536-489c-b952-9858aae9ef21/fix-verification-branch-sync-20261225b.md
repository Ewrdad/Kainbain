# Branch sync + "Cant see settings in the Ui" verification — 2026-12-25 (repeat)

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` run fresh this stage.
- `git rev-list --left-right --count HEAD...origin/main` → `101 0`
  (101 ahead with this task's commits, **0 behind** — already up to
  date, no merge needed).
- `git merge-tree --write-tree HEAD origin/main` → exit 0, tree
  `757a131a5fa9e7ae4e67d1ce3b994c733bf451f1`, no conflicted files.
- Working tree clean before this stage's proof files.

## Settings visibility — fresh live probe this stage

New headless-Chromium probe (Playwright, `ignoreHTTPSErrors` for the
home CA) against the live deployment
(`https://kainbain.home/`, served bundle `index-C306Wtzo.js`,
frontend image `ewrdad/kainbain-frontend:1.0.0-stage84`) at 1440,
1280, 1024, 768, 390 and 320px across `#/`, `#/settings` and
`#/settings/files-repos`:

- At every width × route a labelled Settings control is visible
  (non-zero box, `display:flex`, opacity 1) and hittable at its
  centre (`elementFromPoint`): the `SETTINGS` tab in the tab row
  and/or the pinned `header-settings-button` ("Open Settings") in
  the always-visible header cluster.
- Screenshots inspected visually (`branch-sync-proof-20261225b/`):
  `home-1440.png`, `home-768.png`, `home-390.png`, `home-320.png`,
  `settings-1440.png`, `settings-project-1440.png`. The header shows
  both `SETTINGS` controls and the `Docs Repo Off` pill; clicking
  Settings lands on Project Settings whose **default Project tab**
  shows the Separate Docs Repository section (URL + local path
  fields) without tab-hunting, and Files & Repos shows the same
  fields at the top.
- Served bundle verified to contain `header-settings-button`,
  `header-docs-repo-pill` and `Separate Docs Repository`, and the
  shell is served `Cache-Control: no-store`. The stale-bundle
  watchdog (VersionMismatchBanner) reloads a long-lived tab within
  a minute of a redeploy; a tab opened before that watchdog landed
  still needs one manual reload — the only state in which Settings
  can still appear missing.

## Tests

Focused vitest on this branch (Header, TabNavigator,
VersionMismatchBanner, ProjectSettings): **152 tests passed**
(4 files).

## Note for the human reviewer

Open `https://kainbain.home/` fresh (hard-reload once if your tab
predates the current bundle): the labelled `SETTINGS` button is in
the header at every width and on every view (the headerless
System Settings and monitor views carry their own labelled button),
and Project Settings shows the Separate Docs Repository fields on
the default Project tab.
