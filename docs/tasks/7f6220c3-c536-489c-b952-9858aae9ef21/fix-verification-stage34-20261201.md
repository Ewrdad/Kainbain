# Fix verification — "Cant see settings in the Ui" (stage 34, 2026-12-01)

## Branch freshness (observed this attempt)
- `git fetch origin` then `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 47 ahead** (after merge below).
- Pre-merge: 2 behind / 46 ahead. Behind were `434e9c85 chore(runner): bump runnerVersion to 0.2.6` and `0028e48c fix(muse): disable contributor mode per-host for models lacking a -contributor variant`.
- `git merge-tree --write-tree origin/main HEAD` → exit 0 before merge; `git merge origin/main --no-edit` → clean ort merge, 7 files changed (muse msp contributor-mode + runner 0.2.6), 0 conflicts.
- Post-merge: 0 behind / 47 ahead; `git ls-files -u | wc -l` → **0** unmerged entries. No merge conflicts.
- `frontend/dist/` is gitignored — bundle rebuilt on deploy and grep-verified below, so this stage commits no bundle.

## What was wrong / what this stage did
- This stage is a re-verification pass for the "Cant see settings in the Ui" feedback: the separate-docs-repo feature previously shipped behind collapsed "Advanced options" disclosures and buried Settings tabs, and the deployed app on `origin/main` served a pre-fix bundle with zero `docsRepo` references in `Header.jsx`/`ProjectBasicsSection.jsx`/`SystemSettingsContent.jsx`/`projectSettingsSearch.js`. The branch fixes this with always-visible UI at every discovery point, capped by stage 33's persistent header pill.
- No product-code change was needed beyond the merge of `origin/main`: the branch already contains the full fix (always-visible `DocsRepoFields` with local-path on Create, Settings landing + Files & Repos blocks, System Settings banner, onboarding/project-menu hints, header `📚 Docs On/Off` pill deep-linking to `files-repos`, guide `separate-docs-repo.md`).
- This stage merged `origin/main` to keep the task branch up to date and conflict-free per the stage instruction, then re-ran the test + bundle gates.

## Evidence (observed this attempt)
- FULL frontend suite: `npm run test --prefix frontend -- --run` → **365 files, 5070 passed** (after `npm install --prefix frontend` restored the missing `@babel/parser` that `check:duplicate-identifiers` needs; first run failed only with `MissingParser` before install).
- API focused: `npm run test --prefix api -- routes/projects.docsRepo.test.js project/docsRepo.test.js docsRepoResolution.test.js` → **38 passed**.
- Runner: `node --test runner/project.docsRepo.test.js runner/daemon.test.js` → **203 passed, 0 failed**.
- Production bundle: `npm run build --prefix frontend` → `index-CzDkTfWB.js`, **4.21s green**; `grep -o "Separate Docs Repository"` → **11 hits**, `grep -o "header-docs-repo-pill"` → **1**, `grep -o "createAdvancedOpen"` → **0**, `grep -o "onboarding-docs-repo-hint"` → **1**, `grep -o "project-menu-docs-repo-hint"` → **1**, `grep -o "system-settings-docs-repo-pointer"` → **1**.
- Binary gate: `npm run check:binaries` → **OK (0 binaries checked)**.
- Branch: **0 behind / 47 ahead `origin/main` (post-merge, pre-commit), merge-tree clean, 0 unmerged entries**. No product-code change this stage.

## Where to find it after merge + deploy
1. **Every view**: top header, right of the RETROSPECTIVE tab → `📚 Docs Off` (or `Docs On` when set) — click to jump to Project Settings → Files & Repos. Visible at 1280px and 720px (always labeled).
2. **First run**: Welcome screen → under CREATE NEW PROJECT / ADOPT EXISTING… / SETUP GUIDE → stealth-mode hint.
3. **Project dropdown**: top-left PROJECT pill → footer hint.
4. **Create**: Project dropdown → **+ New Project** → `📚 Separate Docs Repository (optional)` with URL + Local Path inputs, no toggle.
5. **Import**: Project dropdown → **+ Add Existing Project…** → same block after Project Directory.
6. **Existing project**: **Settings** ⚙️ → Project Settings landing bordered `📚 Separate Docs Repository` block or **Files & Repos** top block; search `separate docs repo`. **System Settings** banner with `Open Files & Repos` on every tab.
7. **User guide**: Docs view (`D`) → `separate-docs-repo` article (names the header pill).
