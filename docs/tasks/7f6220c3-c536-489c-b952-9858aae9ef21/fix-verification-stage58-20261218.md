# Stage 58 verification — branch up to date with main, settings visible in UI

## Stage goal
Make sure this task branch is up to date with main and is without merge conflicts.
Human correction carried into this stage: "Cant see settings in the Ui".

## Fresh evidence (this stage, not carried over)
- `git fetch origin`; `git rev-list --left-right --count HEAD...origin/main`
  → `76  0` (76 ahead, 0 behind `origin/main` tip `8e9e2c20`,
  "chore(runner): bump runnerVersion to 0.2.8"). No merge needed.
- `git merge-tree --write-tree origin/main HEAD` → exit 0, no conflict
  output: branch merges conflict-free.
- Live UI is serving this branch's code: frontend container image
  `ewrdad/kainbain-frontend:1.0.0-stage55-87930d8d`, and
  `git diff --name-only 87930d8d..HEAD` lists only `docs/` files (no
  product code), so the deployed bundle is code-identical to HEAD.
  `GET /` returns `Cache-Control: no-store`. The served bundle
  (`assets/index-CrcRS_f5.js`) contains "Separate Docs Repository".
- Focused tests (Header, TabNavigator, ProjectSettings,
  PathsAndReposSection): 4 files, 153 tests passed
  (`npx vitest run` in `frontend/`).
- Real-browser measurement against the live :3100 UI (headless Chromium
  via Playwright, `/tmp/probe58.cjs`, this stage): the labelled SETTINGS
  tab is found, visible and fully inside the viewport at 320 / 390 / 768 /
  1440px (at 390px: x=254.9, right=346.3, width=91.4). Clicking it opens
  Project Settings at every width with `#project-docs-repo-url-input`
  rendered in the first screenful. The Create New Project and Add
  Existing Project dialogs both show `#docs-repo-url-input` ("Separate
  Docs Repository (optional)") directly after the first field, in the
  first viewport, at 390px and 1440px.
  Screenshots inspected visually: `stage58-live-{320,390,768,1440}-landing.png`,
  `stage58-live-{320,390,768,1440}-settings.png`,
  `stage58-live-{390,1440}-createdialog.png`,
  `stage58-live-{390,1440}-adoptdialog.png` in this folder.

## Note
The live :3100 frontend is this branch's bundle deployed manually;
`origin/main` itself does not contain the docs-repo settings yet. The
settings become permanently visible on every deployment once this
branch merges to main — which this stage's 0-behind/conflict-free
check unblocks.

## Conclusion
Branch is 0-behind / conflict-free vs `origin/main`, and Settings (tab,
page, docs-repo fields, and the create/import dialog fields) is
verifiably visible in the live UI at phone through desktop widths.
