# Stage 51 — "Cant see settings in the Ui" (repeated after stage 50)

## Root cause (observed live this stage, before the fix)

Stage 50 showed tab labels from `lg` (1024px) instead of `xl`. Driving the
live `:3100` UI in a real browser at several widths this stage showed that
leaves every window narrower than 1024 CSS px — a scaled laptop display, a
split/half-width browser window, a tablet, a phone — with **no visible word
"Settings" anywhere in the header**: the Settings tab is a bare ⚙️ glyph,
third in the icon row (before screenshots at 900px and 390px, session-local
`/tmp/kb-ui-proof2/live-900.png`, `live-390.png`). 1400px was labelled fine,
which is why the stage-50 proof passed at 1100px while the report recurred.

## Fix

- `frontend/src/components/layout/TabNavigator.jsx` — tab labels are no
  longer responsively hidden at any width (was `hidden lg:inline`). The tab
  row scrolls horizontally on phones, so labelled tabs stay reachable.
- `frontend/src/components/layout/Header.jsx` — Row B (tabs + Docs Repo
  pill) now always scrolls internally (`overflow-x-auto`, was
  `sm:overflow-visible`): with labels always visible the wider strip
  overlapped the pinned right controls at ~900px. InfoTooltip popovers
  portal to `position:fixed`, so scrolling the strip cannot clip them.
- `TabNavigator.test.jsx` — updated guard first (observed failing pre-fix:
  `expected 'hidden lg:inline' not to contain 'hidden'`): every tab label
  span must carry no `hidden`/`lg:inline`/`xl:inline` class at any width.

## Verification

- Focused tests after the final edit: **160 passed** (TabNavigator, Header,
  ProjectBasicsSection, ProjectSettings, PathsAndReposSection).
- ESLint on changed files: 0 errors (2 pre-existing object-injection
  warnings on untouched Header lines 165/262).
- Deployed to live `:3100`: built `ewrdad/kainbain-frontend:1.0.0-840b4d1e`
  from this branch (with this stage's fix), recreated only
  `kainbain-frontend-1` (network `kainbain_default`, alias `frontend`,
  `3100:80`, restart `unless-stopped`); previous container kept stopped as
  `kainbain-frontend-1-rollback-e7f1447b`. Live bundle
  `assets/index-B9vlWNIe.js`.
- Real-browser proof against live `:3100` (screenshots in this folder):
  - `stage51-live-900-board.png` — at 900px the header reads
    ORCHESTRATOR / FILES & REPO / **SETTINGS** / RETROSPECTIVE in words.
  - `stage51-live-390-board.png` — at phone width SETTINGS is labelled in
    the scrollable tab row; MENU text and Docs Repo pill remain visible.
  - `stage51-live-1400-board.png` — desktop unchanged.

## Branch state

- Fetched `origin/main`: branch is **0 behind** main, 67 ahead.
- `git merge-tree origin/main HEAD` exits clean — no merge conflicts.

## Where to find it (live now at :3100)

Hard-refresh the UI and look at the header: the **SETTINGS** tab is labelled
in words at every window width, and the Separate Docs Repository block is
first on the Project Settings landing tab and at the top of Files & Repos.
