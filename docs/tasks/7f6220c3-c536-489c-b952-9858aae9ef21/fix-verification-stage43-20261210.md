# Fix verification — "Cant see settings in the Ui" (stage 43, 2026-12-10)

## Stage goal

Make sure this task branch is up to date with main and is without merge
conflicts, and that the separate-docs-repo settings are visible in the UI
(especially on import/create and in project settings).

## What this stage did (observed, not inferred)

- Branch sync: `git fetch origin main` brought nothing new —
  `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 58
  ahead**. `git merge-tree --write-tree origin/main HEAD` → exit 0,
  `git ls-files -u | wc -l` → **0** (no unmerged paths), working tree clean.
  No merge needed; the branch is conflict-free and current.
- **No product-code change this stage** (all docs-repo UI work was already
  present from prior stages). I re-verified HEAD instead of trusting prior
  claims:
  - Fresh production build `npm run build --prefix frontend` → green (4.47s).
    Bundle `frontend/dist/assets/index-CDCzIJek.js`: `Separate Docs
    Repository` ×13, `header-docs-repo-pill` ×1,
    `explorer-docs-repo-chip` ×1, `Advanced options: separate docs repo` ×2,
    `onboarding-docs-repo-hint` ×1, `system-settings-docs-repo-pointer` ×1.
  - Frontend docs-repo suites: Header, ProjectSettings,
    PathsAndReposSection, ProjectBasicsSection, ProjectExplorer,
    OnboardingEmptyState, SystemSettingsContent → **7 files, 215 tests
    passed**.
  - API docsRepo surface: `routes/projects.docsRepo.test.js` +
    `project/docsRepo.test.js` → **33 tests passed**.

## Why the human may still report "Cant see settings in the Ui"

- Live `:3100` frontend container is `ewrdad/kainbain-frontend:1.0.0-724032d6`
  (this HEAD), created 2026-12-10T20:47Z. Served bundle `index-oS2aK0xY.js`
  has identical docs-repo string counts (13/1/1/2/1/1) — the live UI carries
  the always-visible blocks, the header pill, and the explorer chip.
- The live backend is still built from `main` (`/status` commit
  `1.0.0-28aac94`), so the frontend/backend pair is mixed until the merge
  stage lands. `main` itself ships the feature only behind a collapsed
  "Advanced options" disclosure, which is exactly the invisible form the
  reviewer described before the frontend redeploy.
- A returning browser that cached the pre-branch `index.html` can keep
  loading the old bundle: the branch's `frontend/nginx.conf` already sends
  `Cache-Control: no-store` for `/` so navigations revalidate the shell.

## Where to find it (after merge + deploy — plain navigation)

- Header: persistent `📚 Docs On/Off` pill (once a project is selected) →
  Project Settings → Files & Repos
- FILES & REPO tab: `📚 DOCS On/Off` chip in header actions → same target
- Project Settings → Project tab (default): editable Separate Docs
  Repository block (URL + local path)
- Project Settings → Files & Repos tab: same block at the top with status
- Create/Adopt dialogs: `Advanced options: separate docs repo` visible
  without expanding anything
- Settings → Search: `separate`, `docs repo`, `stealth`
- First-run screen: `Stealth mode? …` hint; System Settings: green pointer
  banner to Project Settings → Files & Repos

## Branch state

- `origin/main...HEAD` = 0 behind / 58 ahead; merge-tree exit 0; unmerged
  paths 0 → conflict-free, ready for merge stage
- Working-tree change this stage: this report only (plus rebuilt
  `frontend/dist`, same deterministic hash `index-CDCzIJek.js`).
