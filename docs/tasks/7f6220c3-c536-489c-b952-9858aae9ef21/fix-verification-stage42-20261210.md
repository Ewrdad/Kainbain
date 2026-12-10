# Fix verification — "Cant see settings in the Ui" (stage 42, 2026-12-10)

## Stage goal

Make sure this task branch is up to date with main and is without merge
conflicts, and that the separate-docs-repo settings are visible in the UI.

## What this stage did (observed, not inferred)

- Branch sync: the branch was **17 commits behind `origin/main`** and 56
  ahead (`git rev-list --count`). `git fetch origin main` plus
  `git merge origin/main --no-edit` merged cleanly (exit 0, no conflict
  markers). Post-merge: **0 behind / 57 ahead**, `git ls-files -u | wc -l`
  → **0** (no unmerged paths), working tree clean.
- **No product-code change this stage** (the merge brought in main's 17
  commits; the branch's own docs-repo UI work was already present). I
  re-verified the merged HEAD instead of trusting prior stages:
  - Fresh production build `npm run build --prefix frontend` → green
    (4.24s). Bundle `frontend/dist/assets/index-CDCzIJek.js`:
    `Separate Docs Repository` ×13, `Advanced options` ×2 (the static
    "Advanced options: separate docs repo" headings), `createAdvancedOpen`
    ×0 — the collapsed toggle from main is gone.
  - Docs-repo UI tests post-merge: Header, ProjectSettings,
    ProjectBasicsSection, PathsAndReposSection, ProjectExplorer →
    **5 files, 177 tests passed**.

## Why the human still reports "Cant see settings in the Ui"

Diagnosed against the live instance (`:3100`, which the reviewer uses):

- `GET /status` → build 637, commit `1.0.0-28aac94` (a `main` merge
  commit), deployed 2026-12-10T11:22Z. The live instance serves **main,
  not this task branch**.
- Served bundle `index-D64DCKNE.js`: `Separate Docs Repository` ×1,
  `Advanced options` ×2, `header-docs-repo-pill` ×0, `stealth` ×0 — the
  collapsed-"Advanced options" UI from main, where the docs-repo fields
  sit behind a disclosure the reviewer never opens.

So the feedback is not reproducible against this branch's build: on the
branch, Create/Adopt dialogs show the docs-repo block without a toggle,
the header carries a persistent "📚 Docs On/Off" pill, the explorer has a
matching chip, and Project Settings shows editable fields on both the
Project and Files & Repos tabs (all covered by the 177 passing tests,
and by stage-41's browser proofs, which remain valid — no product code
changed since).

## Remaining step (out of stage scope)

The reviewer needs a build of this branch (or a merge of this branch
into `main` followed by redeploy) to see the fixed UI. Redeploying the
production instance from here was not attempted: it is outside this
stage's scope and would disturb the live service.
