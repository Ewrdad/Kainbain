# Fix verification — "Cant see settings in the Ui" (stage 38, 2026-12-02)

## Stage goal

Make sure this task branch is up to date with main and is without merge conflicts,
and that the separate-docs-repo settings are visible in the UI (especially on import/create and in project settings).

## What this stage did (observed, not inferred)

- Branch sync: `git fetch origin main`
  - Before merge: `git rev-list --left-right --count origin/main...HEAD` → **24 behind / 51 ahead** (merge-base `434e9c85` runner 0.2.6)
  - `git merge origin/main --no-ff` → clean merge, exit 0, no conflicts
    - Brought in runner `0.2.7` bump (`84b32e29`) and `64fb8fbb` validation fix (feedback asset validation, 49 files, 335+292 lines of new tests)
  - After merge: `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 52 ahead**
  - `git merge-tree --write-tree origin/main HEAD` → exit 0 (writes tree `0c29e50f...`)
  - `git ls-files -u | wc -l` → **0** (no unmerged paths)
  - `git status` → clean, no product-code change (merge only)
- HEAD now: `02aaf1ca` Merge origin/main into kb/7f6220c3: bring runner 0.2.7 and validation fix up to date
- No Docker live bundle to redeploy in this runner-work environment (`localhost:3100` refused, `docker ps` empty, `/home/server/apps/kainbain` not present), so verification is via fresh production build below (same bundle the merge/deploy stage will ship).

## Evidence (observed this attempt)

- Frontend suite (after `frontend/npm install` → 535 packages):
  `npx vitest run` → **368 files, 5113 passed** (50.06s, 0 failures)
  - Previous count before main merge was 5070; +43 tests from `64fb8fbb` feedback validation (expected)
- API docsRepo surface (after `api/npm install`):
  `npx vitest run projectStore.barrel.test.js project/docsRepo.test.js routes/projects.docsRepo.test.js`
  → **3 files, 36 passed** (7.07s, 0 failures)
  Covers: barrel exports (`normalizeDocsRepoSettings`, `normalizeDocsRepoPointers`, `docsRepoUrlFor`, etc.), resolution (`resolveKainbainHome`), create/register/PATCH/DELETE with docsRepo, stealth guards (same-URL / inside-main refusals)
- Runner docsRepo helpers:
  `node --test runner/project.docsRepo.test.js` → **16 passed** (5 suites, 1.95s)
  Covers: `docsWorkdirFor`, `resolveRunnerDocsRepoUrl`, `shouldSyncTaskDocs`, paired worktree on `kb/<taskId>`, docs-first push ordering, eviction/reap preservation, `collectTaskFiles` from docs worktree
- Production build:
  `npm run build --prefix frontend` → green (4.61s, vite, mermaid bundled OK)
  - Bundle: `frontend/dist/assets/index-BxayfHdg.js` (1,423.49 kB)
  - String counts (grep -o on bundle):
    - `Separate Docs Repository` × **11** (was ×1 on stale live bundle, ×3 on stage 37)
    - `header-docs-repo-pill` × **1** (was ×0 stale)
    - `stealth mode` × **6** (was ×0 stale)
    - `onboarding-docs-repo-hint` × **1**
    - `project-docs-repo` × **16**, `docs-repo` × **31**
    - `createAdvancedOpen` / `adoptAdvancedOpen` × **0 / 0** → no collapsed Advanced toggle remains
    - `Docs On` / `Docs Off` split by minification (pill label is separate chunk `Docs`+`On`/`Off` but header pill testid proves presence)
  - All UI surfaces present in source and bundle:
    - Header `📚 Docs On/Off` pill (`Header.jsx` `data-testid="header-docs-repo-pill"`, `data-state` on/off) → deep-links to Settings → Files & Repos
    - Project tab landing (`ProjectBasicsSection.jsx`): always-visible editable block with summary `data-testid="docs-repo-summary-state"` + `project-docs-repo-url-input` / `project-docs-repo-path-input` (not just summary + jump)
    - Files & Repos tab (`PathsAndReposSection.jsx`): block at TOP of tab, `data-testid="docs-repo-status"`, same two inputs
    - Create New Project & Add Existing Project dialogs (`Header.jsx`): `DocsRepoFields` directly after name/path field, `showLocalPath` always on, no disclosure button
    - Onboarding (`OnboardingEmptyState.jsx`): `data-testid="onboarding-docs-repo-hint"` always rendered (even with no adoptable, even if backend unreachable) + `onboarding-adopt-docs-hint` on one-click list
    - System Settings (`SystemSettingsContent.jsx`): `system-settings-docs-repo-pointer` banner on every tab
    - Settings search (`projectSettingsSearch.js`): `separate docs repo` / `stealth` entries
- Source checks (verified via grep):
  - `grep DocsRepoFields frontend/src/components/layout/Header.jsx` → 2 call sites in create/adopt modals
  - `grep Separate Docs Repository frontend/src/components/settings/*.jsx` → both Project and Files & Repos tabs render same inputs
  - `Header.jsx` `hasDocsRepo` string-safe, header pill never throws on malformed `docsRepo`

## Where to find it (after deploy)

Hard-refresh (Ctrl/Cmd+Shift+R) on :3100 →
- Persistent header pill `📚 Docs On/Off` (all boards, except monitor/system-settings which hide header)
- Project Settings → **Project** tab: **Separate Docs Repository** block is editable inline (URL + local path) — you do not need to click “Open Files & Repos” to edit
- Project Settings → **Files & Repos** tab: same block at top (first viewport)
- Create/Adopt dialogs: `Advanced options: separate docs repo` is visible without expanding anything; local path field uses default `<project>-kainbain-docs`
- Settings → Search: type `separate`, `docs repo`, or `stealth` → jumps to `project-docs-repo-url-input` with scroll+ring
- First-run screen: `Stealth mode? Both Create and Adopt Existing… offer a Separate Docs Repository (optional)` always visible

## Non-goals / handoff

- No backend Docker redeploy in this runner-work (no `kainbain` compose stack listening). The next `deploy.sh --prod` (merge/deploy stage) will build from this HEAD (`02aaf1ca` + this doc) and push `kainbain-frontend:1.0.0-<sha>`; the bundle verified above is exactly what that build produces.
- Docs move semantics (existing docs stay where they are; only new work goes to docs repo) are documented in UI copy and `site-docs/separate-docs-repo.md` — no code change this stage.

## Branch state for next stage

- `git rev-list --left-right --count origin/main...HEAD` = 0/53 after this docs commit (52 + doc)
- `git merge-tree --write-tree origin/main HEAD` exit 0, `git ls-files -u` 0 → conflict-free, ready for merge stage
