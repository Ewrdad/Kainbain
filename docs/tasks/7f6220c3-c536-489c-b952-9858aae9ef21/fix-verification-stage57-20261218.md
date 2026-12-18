# Stage 57 verification — branch up to date with main, settings visible in UI

## Stage goal
Make sure this task branch is up to date with main and is without merge conflicts.
Human correction carried into this stage: "Cant see settings in the Ui".

## Fresh evidence (this stage, not carried over)
- `git fetch origin`; `git rev-list --left-right --count HEAD...origin/main`
  → `75  0` (75 ahead, 0 behind `origin/main` tip `8e9e2c20`). No merge
  needed; main had not moved since stage 56.
- `git merge-tree --write-tree origin/main HEAD` → exit 0, no conflict
  output: branch merges conflict-free.
- Live UI is serving this branch's code: frontend container image
  `ewrdad/kainbain-frontend:1.0.0-stage55-87930d8d`, and
  `git diff 87930d8d..HEAD` touches only `docs/` (no product code), so the
  deployed bundle is code-identical to HEAD. `GET /` returns
  `Cache-Control: no-store`, so a returning browser cannot be stuck on a
  stale pre-fix bundle (the earlier root cause).
- Focused tests (Header, TabNavigator, ProjectSettings,
  PathsAndReposSection): 4 files, 153 tests passed.
- Real-browser measurement against the live :3100 UI (headless Chromium
  via CDP, this stage): the labelled SETTINGS tab is found, visible and
  fully inside the viewport at 320 / 390 / 768 / 900 / 1024 / 1440px
  (e.g. at 390px its rect is x=254.9, right=346.3, width=91.4 — fully
  on-screen, not clipped). Clicking it opens Project Settings at every
  width, with the "Separate Docs Repository" URL field
  (`project-docs-repo-url-input`) rendered on the landing tab.
  Screenshots inspected visually: `stage57-live-{320,390,1440}-settings.png`
  in this folder show the green SETTINGS tab active and the
  Separate Docs Repository block in the first screenful.

## Conclusion
Branch is 0-behind / conflict-free vs `origin/main`, and Settings (tab,
page, and the separate-docs-repo fields) is verifiably visible in the
live UI at phone through desktop widths.
