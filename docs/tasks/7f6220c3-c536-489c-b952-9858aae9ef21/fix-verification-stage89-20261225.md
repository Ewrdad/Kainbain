# Branch sync + "Cant see settings in the Ui" verification — stage89, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 111`
  (111 ahead with this task's commits, **0 behind** `origin/main@8e9e2c20`;
  `git merge-base --is-ancestor origin/main HEAD` passes).
- `git merge-tree --write-tree HEAD origin/main` → exit 0, single tree.
- `git merge origin/main --no-edit` → "Already up to date." — no merge
  conflicts possible, no product-code change needed this stage.

## Fresh live probe this stage (not reused from earlier stages)

Live app at `https://kainbain.home` serves bundle
`assets/index-BxPZCt8U.js`, which itself contains
`Separate Docs Repository` ×13. Playwright first-visit contexts (no
stored state) at 320/390/1440px, real locator click on SETTINGS
(`stage89-proof/probe89-results.txt`):

- **18/18 checks pass, zero page errors.** Landing screenshots show the
  labelled **SETTINGS** tab and pinned **⚙️ SETTINGS** button in the
  first viewport at every width; clicking lands on `#/settings` with
  the **Separate Docs Repository** card, URL field and local-path field
  visible by default (eyeballed this stage:
  `stage89-proof/settings-390.png` — green SETTINGS buttons at top,
  `SEPARATE DOCS REPOSITORY OFF` block with the URL input directly
  under Project Details at 390px).
- `git diff fc0e3492..HEAD -- frontend/src api runner shared` is empty:
  HEAD product code is identical to the deployed stage88 fix commit;
  only docs commits landed since, so live == branch for the UI.

If a human tab still doesn't show settings, it's a stale tab on the
pre-stage88 bundle: hard-refresh (`Ctrl/Cmd+Shift+R`). The stage88
app-root stale-bundle watchdog now reloads such tabs automatically
even on headerless views.

## Tests (fresh, this stage)

- Frontend focused vitest (App, VersionMismatchBanner, Header,
  ProjectSettings, PathsAndReposSection): **179 passed**, 0 failed.
- API `routes/projects.docsRepo.test.js`: **15 passed**.
- Runner `project.docsRepo.test.js`: **0 failed**.

No product code changed this stage; only this verification record and
the stage89 proof screenshots.
