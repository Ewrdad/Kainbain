# Branch sync + "Cant see settings in the Ui" verification — stage90, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` run fresh this stage (`origin/main@8e9e2c20`).
- `git rev-list --left-right --count origin/main...HEAD` → `0 112`
  (112 ahead with this task's commits, **0 behind**; merge-base is
  `origin/main` itself).
- `git merge-tree --write-tree HEAD origin/main` → exit 0
  (`af26c10e7ad3de58f424545777de9b6070fde6f6`), no conflicted files.
- `git merge origin/main --no-edit` → "Already up to date." No merge
  needed and no product-code change was required this stage.

## Fresh live probe this stage (not reused from earlier stages)

Live app at `https://kainbain.home` serves bundle
`assets/index-BxPZCt8U.js` (`1.0.0-stage88`); the deployed bundle
contains `Separate Docs Repository` and `header-settings-button`, and
`git diff fc0e3492..HEAD -- frontend/src api runner shared` is empty,
so HEAD product code is identical to the deployed stage88 fix commit.

Fresh Playwright probe (`stage90-proof/probe90-results.txt`, scripts
kept at `/tmp/probe90.mjs`, `/tmp/probe90b.mjs`), first-visit contexts
with no stored state:

- **36/36 main checks pass**: on `/`, `/settings`, `/system-settings`,
  `/observability`, `/docs`, `/accessibility`, `/explorer`,
  `/retrospective`, `/monitor` at 320/390/1440px, a labelled SETTINGS
  control is visible, inside the viewport and hittable at the centre
  point (not covered by another element); a real click on the pinned
  `header-settings-button` lands on `#/settings` at every width.
- **Supplement 6/6**: `/login`, unknown route (`*` → orchestrator
  view) and `/tasks/unknown-id` at 320/1440px also expose a
  visible+hittable SETTINGS control. A real task id could not be
  discovered in the unauthenticated first-visit context (the landing
  makes no `/api/` calls); the task route is covered by the
  unknown-id probe plus the code path: `App.jsx` renders the global
  `Header` for every view except `observability` and
  `system-settings` (`headerVisibility.js`), and those two headerless
  views render their own labelled "Open Settings" / "Open Project
  Settings" controls (both PASS above).
- Eyeballed this stage: `stage90-proof/after-click-390.png` — green
  **SETTINGS** buttons at the top, `PROJECT SETTINGS` tab active, and
  the **SEPARATE DOCS REPOSITORY** card with its URL field directly
  under Project Details at 390px, all in the first viewport.

## Tests (fresh, this stage)

- Frontend focused vitest (Header, ProjectSettings,
  PathsAndReposSection, ProjectBasicsSection): **162 passed**, 0 failed.

## Note for the human reviewer

If a tab still doesn't show settings, it's a stale tab on a
pre-stage88 bundle: hard-refresh (`Ctrl/Cmd+Shift+R`). The stage88
app-root stale-bundle watchdog reloads such tabs automatically even
on headerless views. On a fresh load the labelled **SETTINGS** button
is pinned in the header at every width and route, and Project
Settings shows the Separate Docs Repository fields on the default
Project tab; the create/import project dialogs also carry the
`DocsRepoFields` block (`Header.jsx`).

No product code changed this stage; only this verification record and
the stage90 proof screenshots/results.
