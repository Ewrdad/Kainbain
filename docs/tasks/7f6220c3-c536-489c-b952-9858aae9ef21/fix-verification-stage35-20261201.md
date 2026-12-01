# Fix verification — "Cant see settings in the Ui" (stage 35, 2026-12-01)

## Branch freshness (observed this attempt)
- `git fetch origin main` then `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 48 ahead**. No merge was needed: the branch is already up to date with `origin/main`.
- `git merge-tree --write-tree origin/main HEAD` → exit 0; `git ls-files -u | wc -l` → **0** unmerged entries. No merge conflicts.
- `frontend/dist/` is gitignored — the bundle below was rebuilt locally and grep-verified; this stage commits no bundle.
- No product-code change was needed: the always-visible UI shipped by the branch is intact on this tree (verified below). This stage is a re-verification pass for the "Cant see settings in the Ui" feedback.

## Evidence (observed this attempt)
- FULL frontend suite: `npm run test --prefix frontend -- --run` → **365 files, 5070 passed**.
- API focused: `npm run test --prefix api -- routes/projects.docsRepo.test.js project/docsRepo.test.js docsRepoResolution.test.js` → **38 passed**.
- Runner: `node --test runner/project.docsRepo.test.js runner/daemon.test.js` → **203 passed, 0 failed**.
- Production bundle: `npm run build --prefix frontend` → `index-CzDkTfWB.js` (same hash as stage 34), **✓ built in 3.48s**; `grep -o "Separate Docs Repository"` → **11 hits**, `grep -o "header-docs-repo-pill"` → **1**, `grep -o "createAdvancedOpen"` → **0** (no collapsed Advanced toggle remains), `grep -o "onboarding-docs-repo-hint"` → **1**, `grep -o "project-menu-docs-repo-hint"` → **1**, `grep -o "system-settings-docs-repo-pointer"` → **1**.
- Tests asserting the visible UI exist and pass within the suites above: `Header.test.jsx` (create/adopt fields + `header-docs-repo-pill` On/Off state) and `ProjectSettings.test.jsx` (Files & Repos fields).

## Where to find it after merge + deploy
1. **Every view**: top header, right of the RETROSPECTIVE tab → `📚 Docs Off` (or `Docs On` when set) — click to jump to Project Settings → Files & Repos. Visible at 1280px and 720px (always labeled).
2. **First run**: Welcome screen → under CREATE NEW PROJECT / ADOPT EXISTING… / SETUP GUIDE → stealth-mode hint.
3. **Project dropdown**: top-left PROJECT pill → footer hint.
4. **Create**: Project dropdown → **+ New Project** → `📚 Separate Docs Repository (optional)` with URL + Local Path inputs, no toggle.
5. **Import**: Project dropdown → **+ Add Existing Project…** → same block after Project Directory.
6. **Existing project**: **Settings** ⚙️ → Project Settings landing bordered `📚 Separate Docs Repository` block (URL + local path editable inline) or **Files & Repos** top block; search `separate docs repo`. **System Settings** banner with `Open Files & Repos` on every tab.
7. **User guide**: Docs view (`D`) → `separate-docs-repo` article (names the header pill).
