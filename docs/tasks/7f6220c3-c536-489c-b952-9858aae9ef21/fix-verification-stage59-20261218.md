# Stage 59 verification — branch up to date with main, settings visible in UI

## Stage goal
Make sure this task branch is up to date with main and is without merge conflicts.
Human correction carried into this stage: "Cant see settings in the Ui".

## Fresh evidence (this stage, not carried over)
- `git fetch origin main`; `git rev-list --left-right --count HEAD...origin/main`
  → `77  0` (77 ahead, 0 behind `origin/main` tip `8e9e2c20`). No merge
  needed; no merge commit added.
- `git merge-tree --write-tree origin/main HEAD` → exit 0, tree
  `3a4e8a770245b684e81976a052f2105dfff7e5fb`, no conflict output:
  branch merges conflict-free.
- Live UI still serves this branch's code: frontend container image
  `ewrdad/kainbain-frontend:1.0.0-stage55-87930d8d` on :3100,
  `Cache-Control: no-store`, served bundle `assets/index-CrcRS_f5.js`
  contains "Separate Docs Repository" (13 hits), and
  `git diff --name-only 87930d8d..HEAD` lists only `docs/` files (no
  product code), so the deployed bundle is code-identical to HEAD.
- Focused tests (Header, ProjectMenu, ProjectSettings,
  PathsAndReposSection): 4 files, 168 tests passed
  (`npx vitest run` in `frontend/`). An earlier wrong-cwd invocation
  (`npm --prefix frontend exec`) failed to resolve `@testing-library/jest-dom`;
  rerun from `frontend/` passed — invocation error, not a test failure.
- Real-browser measurement against live :3100 (headless Chromium via
  Playwright, `/tmp/probe59.cjs`, this stage, real clicks only):
  - SETTINGS tab (`button[aria-label="Settings"]`, text "⚙️ SETTINGS")
    found, fully in-viewport at 320 / 390 / 768 / 900 / 1440px.
  - Real click on it opens Project Settings at every width with
    `#project-docs-repo-url-input` rendered (y=472–877 in a 900px-tall
    viewport; at 320px only the field's top edge is in the first
    screenful, heading visible — one small scroll).
  - MENU button visible with the word "MENU" at 390/1440px; real click
    shows "Project Settings — Stealth mode…" menuitem; real click on it
    lands on the docs-repo field.
  - Create-dialog docs field was NOT re-probed via real clicks this
    stage: no visible "Create New Project" button exists on the landing
    screen when a project is already active (count=0 at 390/1440px).
    Stage58 covered it via the internal open-create event; unchanged
    product code since (docs-only diff above) keeps that valid.
  - Screenshots inspected visually: `stage59-live-{320,390,768,900,1440}-landing.png`,
    `stage59-live-{320,390,768,900,1440}-settings.png`,
    `stage59-live-{390,1440}-menu.png`, `stage59-live-{390,1440}-menu-settings.png`
    in this folder.

## Note
`origin/main` itself does not contain the docs-repo settings yet; they
are visible on the live :3100 deployment carrying this branch's bundle,
and become permanent on every deployment once this branch merges —
which this stage's 0-behind/conflict-free check unblocks. If settings
still can't be seen, check the deployment being viewed is the :3100
branch bundle (hard-refresh; the page is `no-store`) and not a
main-branch deployment.

## Conclusion
Branch is 0-behind / conflict-free vs `origin/main`, and Settings (tab,
Menu entry, page, docs-repo fields) is verifiably visible and clickable
in the live UI at phone through desktop widths. No product-code change
was needed this stage.
