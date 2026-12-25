# Branch sync + "Cant see settings in the Ui" verification — 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 98`
  (0 behind main — already up to date, no merge needed; 98 ahead with
  this task's commits).
- `git merge-tree --write-tree origin/main HEAD` → exit 0, tree
  `a011d952f00ed1b9e115dcf3871e4ad5a404db04`, no conflicted files.
- Working tree clean before this stage's docs commit.

## Settings visibility — fresh live probe this stage

Fresh headless-Chromium probe (own script, `/tmp/probe-settings.mjs`)
against the live deployment (`https://kainbain.home/`, served bundle
`index-HtZaeIQk.js`, frontend image
`ewrdad/kainbain-frontend:1.0.0-stage83`) at 1440px, 390px and 320px
widths across `#/`, `#/settings`, `#/system-settings`,
`#/observability`, `#/docs`, `#/accessibility`, `#/explorer` and
`#/retrospective`:

- Every route × width (24/24) has a labelled Settings control that is
  visible (non-zero, in-viewport) and hittable (`elementFromPoint` at
  its centre) — the `SETTINGS` tab and/or the pinned
  `header-settings-button` ("Open Settings") in the always-visible
  header cluster; the two headerless views (`system-settings`,
  `observability`) each carry their own labelled Settings button.
- On `#/settings` the default Project tab shows the Separate Docs
  Repository section without any tab-hunting.
- Screenshots inspected visually: `branch-sync-proof/`
  (`probe-home-{1440,390,320}.png`, `probe-settings-{1440,390,320}.png`).
  At 320px the pinned `SETTINGS` button sits in the second header row,
  fully labelled and unclipped.

## Tests

- Focused vitest on this branch (Header, VersionMismatchBanner,
  ProjectSettings): **148 tests passed** (3 files).

## Note for the human reviewer

Open `https://kainbain.home/` fresh (hard-reload once if a tab was
left open from an older bundle): the labelled `SETTINGS` button is in
the header at every width and on every view, and Project Settings
shows the Separate Docs Repository fields on the default Project tab.
A tab that has been open since before the stale-bundle watchdog
landed (stage64) cannot update itself — one manual reload picks up
the current bundle, whose shell is served `Cache-Control: no-store`.
