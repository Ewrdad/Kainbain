# Branch sync + "Cant see settings in the Ui" verification — stage79, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count HEAD...origin/main` → `100 0`
  (0 behind `origin/main@8e9e2c20` — already up to date; 100 ahead with
  this task's commits).
- Trial `git merge --no-commit --no-ff origin/main` → "Already up to
  date." (aborted, nothing to merge). No merge conflicts possible.
- Working tree clean before this stage's docs commit.

## Settings visibility — fresh live probe this stage

The human correction repeated ("Cant see settings in the Ui"), so this
stage re-verified the live deployment directly rather than trusting
prior stages:

- Live frontend: `kainbain-frontend-1`
  (`ewrdad/kainbain-frontend:1.0.0-stage83`, built 13:31 today) served
  at `https://kainbain.home/` and `http://localhost:3100/` — both return
  the same bundle `assets/index-HtZaeIQk.js`. The bundle contains the
  `Open Settings` pinned button and the `Separate Docs Repository`
  fields (grep-verified inside the container).
- HTML is served `Cache-Control: no-store`, so a reload always picks up
  the current bundle hash — no stale-tab explanation remains.
- Source equivalence: live image was built from `baf83505`; HEAD is
  `ef29fbbf`; `git diff baf83505..HEAD -- frontend api runner shared`
  is empty (docs/proof files only), so live == HEAD functionally.

Fresh headless-Chromium probe (`scratch/probe84.mjs`, plus re-run of
`scratch/probe83.mjs`) against `https://kainbain.home` at 1440/1024/768px
across `#/`, `#/settings`, `#/system-settings`, `#/observability`,
`#/explorer`, `#/docs`, `#/retrospective`, `#/accessibility`, `#/login`
(27/27 combos), plus 390px first-visit and no-project settings click:

- Every route × width has a labelled Settings control that is visible
  (in-viewport) and hittable (`elementFromPoint` at centre returns the
  control). Headerless surfaces carry their own labelled button:
  observability (`Open Settings`), system-settings (`PROJECT SETTINGS`).
- Clicking the pinned Settings button at 390px lands on `#/settings`
  whose default PROJECT SETTINGS tab shows the `SEPARATE DOCS
  REPOSITORY` card and `SEPARATE DOCS REPOSITORY URL (OPTIONAL)` field.

Screenshots eyeballed this stage: `stage79-proof/desktop1440-home.png`
(SETTINGS tab + pinned SETTINGS button in header), `stage79-proof/A-firstvisit-390.png`
(phone board, SETTINGS twice), `stage79-proof/D-noproject-settings-390.png`
(settings page with docs-repo field).

## Tests

Focused vitest (Header, ProjectSettings, PathsAndReposSection,
ProjectBasicsSection, headerVisibility): **165 passed**, 0 failed.

## Verdict

Branch is current with `origin/main` with no conflicts, and Settings
(including the separate-docs-repo fields) is visible and clickable in
the live UI at phone, tablet and desktop widths on every route.
No code change was needed this stage; docs/proof only.
