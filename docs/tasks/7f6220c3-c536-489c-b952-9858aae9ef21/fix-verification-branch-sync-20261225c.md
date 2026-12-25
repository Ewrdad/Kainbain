# Branch sync + "Cant see settings in the Ui" — 2026-12-25 (stage82)

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` run fresh this stage.
- `git rev-list --left-right --count HEAD...origin/main` → `104 0`
  (104 ahead with this task's commits, **0 behind** `origin/main@8e9e2c20`
  — already up to date, no merge needed).
- `git merge-tree --write-tree HEAD origin/main` → exit 0, tree
  `54c400ca1243f6eb05ad144ff1d2a5344cbf4416`, no conflicted files.

## Root cause found this stage: a settings fix stranded off-branch

The stage83 fix (settings tab bar wraps so the Search input cannot
cover/clip over the section tabs at narrow widths) existed only on
`kb-recovery/7f6220c3-.../2026-12-25T13-33-46-490Z` (`f2b96aa9`) —
parked during a worktree eviction and never landed on this branch, and
the live frontend (`1.0.0-stage84`, bundle `index-C306Wtzo.js`) never
contained it. Reproduction against the live site before the redeploy
(`stage82-proof/probe82-before.txt`, screenshots in
`stage82-proof/`): at 240px the Search input sat at x=168 w=176
(right edge 344 > 240px viewport, visibly clipped as "Search setti…"
in `settings-240.png` before), and at 320px it likewise overflowed
(right edge 344 > 320).

Fix landed on this branch this stage (files from `f2b96aa9`):
`frontend/src/components/settings/ProjectSettings.jsx` (tab-bar row
`flex-wrap`, tablist `min-w-0`),
`frontend/src/components/settings/SettingsSearchInput.jsx`
(`max-w-full`), plus the regression test in
`ProjectSettings.test.jsx` ("tab bar row wraps so the search cannot
cover the section tabs at narrow widths").

## Redeploy + fresh live probe

Frontend image `ewrdad/kainbain-frontend:1.0.0-stage85` built from
this branch (bundle `index-HtZaeIQk.js`, verified to contain
`header-settings-button`), deployed via
`/home/server/apps/kainbain` compose (`KAINBAIN_FRONTEND_TAG` bumped
to `1.0.0-stage85`); live shell now serves `index-HtZaeIQk.js`.

Fresh headless-Chromium probe (`/tmp/probe82.mjs`, full results in
`stage82-proof/probe82-after.txt`) at 240/320/390/768/1440px, real
click on the pinned `header-settings-button`:

- **10/10 OK**: labelled SETTINGS button visible+hittable on home at
  every width; clicking it lands on `#/settings` with the PROJECT
  SETTINGS tab visible+hittable and "Separate Docs Repository"
  present.
- Search input now drops below the tabs fully inside the viewport at
  narrow widths (240px: x=24, right edge 200 ≤ 240; was 344). Visible
  in `stage82-proof/settings-240.png` (after) vs the clipped input
  in the before probe.

## Tests

Focused vitest (ProjectSettings, SettingsSearchInput): **87 passed**
(2 files), including the restored narrow-width regression test.

## Note for the human reviewer

Open `https://kainbain.home/` fresh (hard-reload once if your tab
predates bundle `index-HtZaeIQk.js`): the labelled `SETTINGS` button
is pinned in the header at every width/route, and Project Settings
shows the Separate Docs Repository fields on the default Project tab,
with the settings search no longer spilling over the section tabs at
narrow widths.
