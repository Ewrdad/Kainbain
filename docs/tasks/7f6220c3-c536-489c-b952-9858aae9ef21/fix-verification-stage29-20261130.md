# Fix verification — "Cant see settings in the Ui" (stage 29, 2026-11-30)

## Branch freshness (observed this attempt)
- `git fetch origin` then `git rev-list --left-right --count HEAD...origin/main` → **40 ahead / 33 behind** before sync.
- `git merge origin/main --no-commit` → automatic merge, **0 unmerged entries** (`git ls-files -u | wc -l` = 0), no conflicts.
- Committed merge `c195be55`: "Merge origin/main into kb/7f6220c3: bring runner 0.2.5, canary quarantine, run-tests single-source, head-contention fixes up to date; preserve always-visible docs-repo UI".
- After commit: **41 ahead / 0 behind `origin/main`**; `git merge-base HEAD origin/main` == `origin/main` (`c8b19df9`, runner 0.2.5). Branch contains `origin/main` at `c8b19df9`. No merge conflicts.
- `frontend/dist/` is gitignored — bundle rebuilt on deploy and grep-verified below, so the stage commits no bundle.

## What was wrong / what this stage did
- No product code change was needed: the always-visible docs-repo UI from stages 16–28 is on this branch and intact after the `origin/main` sync (verified below). The human feedback "Cant see settings in the Ui" is explained by the **deployed** app serving the pre-fix bundle (`index-DvioPJ-U.js`): collapsed `createAdvancedOpen`/`adoptAdvancedOpen` disclosure with `useState(false)`, Create omits local-path props (`k&&(...)`). A reviewer on that URL sees at most a collapsed "Advanced options" row. This branch's bundle (`index-D67zZPYL.js`) renders the block unconditionally with `showLocalPath:!0`. **Merge this branch to `main`, deploy, then hard-refresh (`Ctrl/Cmd+Shift+R`).** The runner cannot deploy from here (no local API server on this host; backend at `:3100` is a separate LAN host).

## Evidence (observed this attempt, post-merge tree)
- FULL frontend suite: `npm run test --prefix frontend -- --run` → **365 files, 5064 passed** (48.85s, observed this attempt).
- API full suite: `npm run test --prefix api` → **482 files, 7840 passed, 3 skipped** (199.59s; includes `routes/projects.docsRepo.test.js` docs-repo validation + 400/409 mapping, plus new `taskFinalize.headContention` from merged main).
- Runner: `node --test runner/project.docsRepo.test.js runner/daemon.test.js` → **203 passed, 0 failed** (adjacent checkout, synced `kb/<taskId>` branches, paired docs-worktree preservation).
- Production bundle: `npm run build --prefix frontend` → `index-D67zZPYL.js`, **4.77s green**; `grep -o "Separate Docs Repository"` → **7 hits**, `grep -o "Advanced options: separate docs repo"` → **2** (Create + Adopt), `grep -o "createAdvancedOpen|adoptAdvancedOpen"` → **0**, `grep -o "Docs Repository Local Path (optional)"` → **2**.
- Compiled-bundle forensics: `grep -o "create-project-advanced"` snippet shows unconditional render: `(0,Z.jsxs)(`div`,{id:`create-project-advanced`,children:[(0,Z.jsx)(`p`,…`Advanced options: separate docs repo`),…(0,Z.jsx)(bE,{docsRepoUrl:…,docsRepoLocalPath:…,setDocsRepoLocalPath:…,showLocalPath:!0})]})` — no `k&&` / `te&&` guard, both URL + local path always visible.
- Source proof: `grep -rn "createAdvancedOpen|adoptAdvancedOpen"` across `frontend/src/ api/ runner/ shared/` → **0 matches** (exit 1); `Header.jsx` renders docs-repo block directly after Project Name / Project Directory with `DocsRepoFields` + `showLocalPath` on both; `Modal.jsx` backdrop `z-[55]` above bottom bar (z-50) intact; `ProjectBasicsSection.jsx` `data-testid="docs-repo-summary-state"` + `project-docs-repo-url-input` / `project-docs-repo-path-input`; `SystemSettingsContent.jsx` `data-testid="system-settings-docs-repo-pointer"` with `href="#/settings/files-repos"`.
- Branch: **41 ahead / 0 behind `origin/main`, merge-tree clean, 0 unmerged entries**, working tree clean except this verification file.

## Diagnosis (why "Cant see settings in the Ui" persists)
- Settings ARE visible on this branch on every surface (bundle strings + 5064 frontend + 7840 API + 203 runner gates above). They are NOT visible on `origin/main` or the currently deployed bundle — on `main`, `Header.jsx` still has the collapsed `createAdvancedOpen`/`adoptAdvancedOpen` disclosure, and deployed `index-DvioPJ-U.js` encodes exactly that collapsed behavior. Those fixes live only in this branch's 41 commits. **Merge this branch to `main`, deploy, then hard-refresh to drop the old bundle.**

## Where to find it after merge + deploy
1. **Create**: Project dropdown → **+ New Project** → second field `Advanced options: separate docs repo` → `📚 Separate Docs Repository (optional)` with `Docs Repository URL (optional)` + `Docs Repo Local Path (optional)` — no toggle to click, always visible.
2. **Import**: Project dropdown → **+ Add Existing Project…** → same always-visible block directly after Project Directory.
3. **Existing project**: **Settings** (TabNavigator ⚙️) → **Project Settings** landing → bordered `📚 Separate Docs Repository On/Off` (`data-testid="docs-repo-summary-state"`) with editable URL + local path inputs inline; or **Files & Repos** → same block at the top; or search `separate docs repo` / `kainbain docs` / `stealth`. **System Settings** (System Menu / `S`) shows the primary banner (`data-testid="system-settings-docs-repo-pointer"`) with `Open Files & Repos` button on every tab.
