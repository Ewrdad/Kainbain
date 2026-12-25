# Branch sync + "Cant see settings in the Ui" — stage78 verification (2026-12-25)

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 99`
  (0 behind `origin/main` (`8e9e2c20`) — already up to date, no merge
  needed; 99 ahead with this task's commits).
- `git merge-tree --write-tree origin/main HEAD` → exit 0, tree
  `b2223b0cdca10b6b0377b467def4fb6b78a004ce`, no conflicts.
- Working tree clean before this stage's docs commit.

## Settings visibility — fresh probes this stage (not reused from prior stages)

Live deployment `https://kainbain.home/` (bundle `index-HtZaeIQk.js`,
frontend image `ewrdad/kainbain-frontend:1.0.0-stage83`, built from this
branch; verified the served JS contains `header-settings-button`,
`Docs Repo` and `Separate Docs Repository`):

1. All 8 routes (`#/`, `#/settings`, `#/system-settings`,
   `#/observability`, `#/docs`, `#/accessibility`, `#/explorer`,
   `#/retrospective`) × widths 1440/390/320 (24/24): a labelled Settings
   control (`SETTINGS` tab and/or pinned `Open Settings` button, or the
   headerless views' own button) is visible and hittable
   (`elementFromPoint` at its centre).
2. Real mouse click on a task card at 1440×900, 390×844, 844×390
   (landscape) and 320×568: at 390px the phone task inspector covers the
   header but carries its own visible `SETTINGS` button at the top
   (`stage78-proof/taskclick-390x844.png`); elsewhere the header
   Settings controls stay hittable.
3. Create New Project dialog (`stage78-proof/create-390x700.png`) and
   Add Existing Project dialog show the Separate Docs Repository URL +
   local-path fields directly after the first field, no collapsed
   disclosure, at 1440×900, 1280×600, 390×700 and 320×568.
4. Project menu at 320×568 (`stage78-proof/projmenu-320x568.png`) shows
   `+ New Project` / `+ Add Existing Project…`.
5. `#/login` also renders the global header with Settings controls.

Screenshots inspected visually this stage: home + settings at 1440px,
home at 320px, create dialog at 390×700, project menu at 320×568, task
inspector at 390×844 — all in `stage78-proof/`.

## Tests

- `Header.test.jsx` + `ProjectSettings.test.jsx` on this branch:
  **141 tests passed** (2 files).

## Note for the human reviewer

If Settings still isn't visible, the tab is almost certainly serving a
bundle cached from before the stale-bundle watchdog (stage64): the
shell is now served `Cache-Control: no-store`, so one hard reload picks
up the current bundle, whose header shows a labelled `SETTINGS` button
twice (tab row + pinned cluster) at every width.
