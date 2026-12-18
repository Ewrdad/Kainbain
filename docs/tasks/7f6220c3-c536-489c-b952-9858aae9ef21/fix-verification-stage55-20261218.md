# Stage 55 — "Cant see settings in the Ui" (320px clip fixed) + branch sync

## Branch state (observed this stage)

- `git fetch origin` → ok. `git rev-list --left-right --count
  origin/main...HEAD` → **0 behind / 73 ahead**.
- `git merge-base --is-ancestor origin/main HEAD` → yes;
  `git merge-tree` of the two tips → clean (exit 0, no conflicts).
- Stage 54's fix (`54a3092d`, lg stacking so the Docs Repo pill cannot
  paint over the Settings tab at 768px) existed only on a recovery
  branch — that session died after deploying it to live `:3100` but
  before pushing. Fast-forwarded onto this branch this stage so the
  deployed bundle and the branch agree.

## Root cause found this stage (live probe, stage54 bundle)

Re-probed the live UI at 320/390/640/768/900/1024/1280/1440/1920px
(Playwright/Chromium, bounding boxes + `elementFromPoint`):

- ≥390px: SETTINGS tab, Docs Repo pill and MENU all fully visible and
  uncovered (stage 52–54 fixes hold).
- **320px: the labelled SETTINGS tab was clipped off the right edge of
  the horizontally scrolling tab strip** — rect 255..346px in a 320px
  viewport, Retrospective entirely off-screen, and the strip showed no
  scroll affordance. On a narrow phone the word "Settings" simply was
  not on screen.

## Fix (`87930d8d`)

Below `sm` the header tab row now **wraps** instead of scrolling
sideways: `Header.jsx` tab row (`flex-wrap sm:flex-nowrap
sm:overflow-x-auto`), its TabNavigator wrapper, and the
`TabNavigator.jsx` nav all wrap below sm and keep the previous
single-line scrolling behaviour from sm up. New regression test in
`Header.test.jsx` asserting the wrap contract on all three layers
(fails on the old code, passes now).

## Deployed + re-probed

- Frontend image `1.0.0-stage55-87930d8d` built and pinned live via
  `KAINBAIN_FRONTEND_TAG` in `~/apps/kainbain/.env`; `:3100` now serves
  `assets/index-CrcRS_f5.js`.
- Fresh probe: SETTINGS tab rect at 320px is now (8,102,91,44),
  right edge 99px ≤ 320px viewport, not covered
  (`stage55-final-320-board.png`); at 768px unchanged and visible
  (`stage55-final-768-board.png`). All widths 320–1920px probed with
  `inViewport=true`, `coveredBy=null` for the tab, pill and MENU.

## Tests

- New test fails before the fix, passes after.
- Header + TabNavigator + ProjectMenu + ProjectSettings +
  PathsAndReposSection + ProjectBasicsSection +
  SystemSettingsContent → **211 passed (7 files)**.
- ESLint on the three touched files → 0 errors (2 pre-existing
  warnings in untouched TabNavigator code).

## If you still cannot see it

Hard-refresh once (`Ctrl+Shift+R`): tabs opened before this deploy run
the old bundle until reload. The tab itself carries the word
**SETTINGS** at every width now; the pinned **Docs Repo Off** pill
(top-right) and **MENU → Project Settings** deep-link straight to the
Separate Docs Repository fields (Files & Repos tab, block at the top).
