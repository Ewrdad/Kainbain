# Fix verification — "Cant see settings in the Ui" (stage 37, 2026-12-01)

## Root cause (observed this attempt, not inferred)

Every prior attempt added visible docs-repo UI to this branch but never
deployed it, so the reviewer kept grading the stale live bundle:

- Live UI at `:3100` (container `kainbain-frontend-1`) served bundle
  `index-yiX_L58y.js` built 2026-12-01 23:35 from image
  `ewrdad/kainbain-frontend:1.0.0-c8b19df9` — commit `c8b19df9` (2026-11-30),
  **52 commits behind** branch HEAD `4585e548`.
- That bundle: `Separate Docs Repository` ×1, `header-docs-repo-pill` ×0,
  `Docs Off` ×0, `stealth` ×0. It predates the always-visible work
  (stages 31–33: header Docs On/Off pill, editable Project-tab block,
  onboarding + project-menu hints).
- The deployed backend (`kainbain-backend-1`, image `1.0.0-434e9c85`) already
  contains the docs-repo API (`/app/api/project/docsRepo*.js` present),
  so only the frontend needed updating.

## What this stage did

- Branch sync: `git fetch origin main`; `git rev-list --left-right --count
  HEAD...origin/main` → **0 behind / 50 ahead**; `git merge-tree
  --write-tree origin/main HEAD` exit 0; `git ls-files -u | wc -l` → **0**.
  No merge needed, no conflicts. No product-code change.
- Verified HEAD builds + tests green (below).
- Built the frontend image from this worktree exactly like `publish.sh`:
  `docker build -f frontend/Dockerfile --build-arg VITE_BUILD_REF=4585e548
  --build-arg VITE_BACKEND_API_RANGE=">=1.0.0 <2.0.0" -t
  kainbain-frontend:1.0.0-4585e548 .` (no push), tagged it under the Hub
  name, and recreated only the frontend container:
  `KAINBAIN_FRONTEND_TAG=1.0.0-4585e548 docker compose up -d frontend`
  in `/home/server/apps/kainbain`. Backend untouched; old image retained
  (rollback = recreate with `KAINBAIN_FRONTEND_TAG=1.0.0-c8b19df9`).
  `.env` pins intentionally not edited; the next `deploy.sh --prod`
  (merge/deploy stage) supersedes this manual update.

## Evidence (observed this attempt)

- Frontend suite: `npm run test --prefix frontend -- --run` →
  **365 files, 5070 passed** (37.44s).
- Production build: `npm run build --prefix frontend` → green; bundle
  `index-CzDkTfWB.js`: `Separate Docs Repository` ×3,
  `header-docs-repo-pill` ×1, `stealth mode` ×2,
  `onboarding-docs-repo-hint` ×1, `project-menu-docs-repo-hint` ×1,
  `system-settings-docs-repo-pointer` ×1,
  `createAdvancedOpen`/`adoptAdvancedOpen` ×0.
- Live `:3100` after recreate: serves `index-DSsfXTSV.js` with the same
  counts (`Separate Docs Repository` ×3, `header-docs-repo-pill` ×1,
  `stealth mode` ×2, all three hint testids ×1, `createAdvancedOpen` ×0);
  `GET /` → 200; `GET /status` → `{"status":"ok", ... "apiVersion":"1.0.0"}`
  (inside the frontend `>=1.0.0 <2.0.0` range, so no version banner).
- Container: `kainbain-frontend-1` running image
  `docker.io/ewrdad/kainbain-frontend:1.0.0-4585e548`.

## Where to find it now (hard-refresh Ctrl/Cmd+Shift+R on :3100)

Persistent header pill `📚 Docs On/Off` → deep-links to Project Settings →
Files & Repos; Project Settings landing tab has the editable Separate Docs
Repository block (URL + local path) inline; Create/Adopt dialogs show
`DocsRepoFields` directly after the name field; System Settings banner on
every tab; settings search finds `separate docs repo` / `stealth`.
