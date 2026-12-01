# Fix verification — "Cant see settings in the Ui" (stage 36, 2026-12-01)

## Branch freshness (observed this attempt)
- `git fetch origin main` then `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 49 ahead**. No merge was needed: the branch is already up to date with `origin/main`.
- `git merge-tree --write-tree origin/main HEAD` → exit 0. No merge conflicts.
- `frontend/dist/` is gitignored — the bundle below was rebuilt locally and grep-verified; this stage commits no bundle.
- No product-code change was needed: the always-visible UI shipped by the branch is intact on this tree (verified below with a live browser). This stage is a re-verification pass for the repeated "Cant see settings in the Ui" feedback.

## Live-browser proof (observed this attempt)
A temporary Playwright spec drove the self-provisioned scratch stack (API :3399 + vite :5299, fresh fixture project `Proof Docs …`) and asserted each surface visible, then screenshotted it; the spec was deleted afterwards (throwaway probe, not part of the deliverable). Result: **1 passed (10.2s)**.

| Surface | Assertion | Proof |
|---|---|---|
| Header pill (every view) | `header-docs-repo-pill` visible, text "Docs Off" | [stage36-proof-1-pill.png](stage36-proof-1-pill.png) |
| Settings landing (Project tab) | "SEPARATE DOCS REPOSITORY" + editable URL/local-path inputs visible in first viewport | [stage36-proof-2-settings-landing.png](stage36-proof-2-settings-landing.png) |
| Files & Repos tab | `#project-docs-repo-url-input` visible at top of tab | [stage36-proof-3-files-repos.png](stage36-proof-3-files-repos.png) |
| Create New Project dialog | `Advanced options: separate docs repo` block with URL + local path directly after Project Name, no toggle | [stage36-proof-4-create.png](stage36-proof-4-create.png) |
| Add Existing Project (import) dialog | same block directly after Project Directory | [stage36-proof-5-adopt.png](stage36-proof-5-adopt.png) |

## Automated evidence (observed this attempt)
- FULL frontend suite: `npm run test --prefix frontend` → **365 files, 5070 passed**.
- API focused: `npm run test --prefix api -- routes/projects.docsRepo.test.js project/docsRepo.test.js` → **33 passed**.
- Production bundle: `npm run build --prefix frontend` → `index-CzDkTfWB.js` (same hash as stage 34/35), built in 3.63s; grep counts on the bundle: `Separate Docs Repository` **11**, `header-docs-repo-pill` **1**, `project-docs-repo-url-input` **8**.
- Tests asserting the visible UI also pass within the full suite: `Header.test.jsx` (create/adopt fields + pill On/Off) and `ProjectSettings.test.jsx` (Files & Repos fields).

## Where to find it after merge + deploy
1. **Every view**: top header, right of RETROSPECTIVE → `📚 Docs Off` (or `Docs On` when set) — click jumps to Project Settings → Files & Repos. Always labeled, 1280px and 720px.
2. **First run**: Welcome screen → under CREATE NEW PROJECT / ADOPT EXISTING… / SETUP GUIDE → stealth-mode hint.
3. **Project dropdown**: top-left PROJECT pill → footer hint.
4. **Create**: Project dropdown → **+ New Project** → `📚 Separate Docs Repository (optional)` with URL + Local Path inputs, no toggle.
5. **Import**: Project dropdown → **+ Add Existing Project…** → same block after Project Directory.
6. **Existing project**: **Settings** ⚙️ → Project Settings landing bordered `📚 Separate Docs Repository` block (URL + local path editable inline) or **Files & Repos** top block; search `separate docs repo`. **System Settings** banner with `Open Files & Repos` on every tab.
7. **User guide**: Docs view (`D`) → `separate-docs-repo` article (names the header pill).
