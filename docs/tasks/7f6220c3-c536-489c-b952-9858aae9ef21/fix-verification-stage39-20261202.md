# Fix verification — "Cant see settings in the Ui" (stage 39, 2026-12-02)

## Stage goal

Make sure this task branch is up to date with main and is without merge conflicts,
and that the separate-docs-repo settings are visible in the UI (especially on import/create and in project settings).

## What this stage did (observed, not inferred)

- Branch sync: `git fetch origin main`
  - `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 53 ahead** (merge-base `84b32e29` runner 0.2.7 — HEAD already contained the stage-38 merge `02aaf1ca`)
  - No merge needed this stage (already current; nothing new on origin/main).
  - `git merge-tree --write-tree origin/main HEAD` → exit 0
  - `git ls-files -u | wc -l` → **0** (no unmerged paths)
  - `git status` → clean except this stage's changes below
- Fresh production build: `npm run build --prefix frontend` → green (4.48s, vite, mermaid bundled OK)
  - Bundle: `frontend/dist/assets/index-BxayfHdg.js` (1,423.49 kB)
  - String counts (grep -o on bundle): `Separate Docs Repository` × **11**, `header-docs-repo-pill` × **1**, `stealth mode` × **6**, `explorer-docs-repo-chip` × **1** (new this stage)
- **Real-browser verification from the fresh build** (first stage to do this — previous stages verified with JSDOM environment + string counts only, never pixel inspection):
  - Fresh API started on `:3100` with throwaway `PROJECTS_ROOT`/`NOTES_SPACE_ROOT` so the production bundle it serves is exactly what a reviewer would load; driven with Playwright (headless Chromium), one human-visible action per check.
  - Screenshots (`stage39-proof-*.png` in this folder) were opened and pixel-inspected — see "Where to find it" for the route per shot.
- **One real visibility gap found and fixed — FILES & REPO had zero mention of the docs repo:**
  - `ProjectExplorer` (the FILES & REPO tab) contained no `docsRepo`/`Separate`/`stealth` reference at all (`grep` → 0 hits). A reviewer hunting for repo settings in FILES & REPO — the most natural place for it, given the tab name — found nothing. The setting lived only under SETTINGS.
  - Fix: added a `📚 Docs On/Off` chip to the explorer header quick actions (`frontend/src/components/explorer/ProjectExplorer.jsx`, `data-testid="explorer-docs-repo-chip"`, `data-state` on/off, string-safe `hasDocsRepo`, gated on `activeProjectId` like the header pill), deep-linking to Project Settings → Files & Repos via `setView('settings', { section: 'files-repos' })`.
  - Added 2 tests in `frontend/src/components/explorer/ProjectExplorer.test.jsx` (Off state + click deep-link; On state with a `docsRepo.url`).
- No backend Docker redeploy in this runner-work environment (`localhost:3100` was our own throwaway API; no compose stack), so the next `deploy.sh --prod` (merge/deploy stage) will ship this HEAD. Note: docs-repo product code is byte-identical to the stage-37 deploy claim (`git diff 4585e548..HEAD -- frontend/src/components/settings frontend/src/components/layout/Header.jsx frontend/src/components/layout/DocsRepoFields.jsx frontend/src/components/onboarding api/projectStore.js runner/project.js runner/daemon.js` → empty), so a redeploy from this branch shows everything below; if the reviewer still sees nothing after that redeploy, hard-refresh (Ctrl/Cmd+Shift+R) to drop a cached bundle.

## Evidence (observed this attempt, real browser, fresh build)

- Frontend suite: `npx vitest run` (frontend) → **368 files, 5115 passed** (51.41s, 0 failures; +2 new explorer chip tests vs stage-38's 5113)
  - Explorer file alone: `npx vitest run src/components/explorer/ProjectExplorer.test.jsx` → **24 passed** (1.92s)
- API docsRepo surface: `npx vitest run projectStore.barrel.test.js project/docsRepo.test.js routes/projects.docsRepo.test.js` (api) → **36 passed** (7.43s)
- Runner docsRepo helpers: `node --test runner/project.docsRepo.test.js` → **16 passed** (5 suites, 1.97s)
- ESLint on changed files (`ProjectExplorer.jsx`, `ProjectExplorer.test.jsx`) → clean (exit 0)

Live-DOM proofs from the fresh build (Playwright, headless Chromium):

| # | Route / action | Observed result |
|---|---|---|
| 1 | `/` fresh (no projects) | Onboarding hint visible: "Stealth mode? Both Create and Adopt Existing… offer a Separate Docs Repository (optional)…" (`stage39-proof-1`) |
| 2 | `/` → Create New Project | `Advanced options: separate docs repo` block in first viewport; `#docs-repo-url-input` + `#docs-repo-local-path-input` visible (`stage39-proof-2`) |
| 3 | `/` → Adopt Existing… | Same block directly after Project Directory; both inputs visible (`stage39-proof-3`) |
| 4 | `/` with project → header | `📚 Docs Off` pill visible (`data-testid="header-docs-repo-pill"`, `data-state="off"`); click → `#/settings/files-repos` (`stage39-proof-4`) |
| 5 | `/settings/project` | Editable `Separate Docs Repository` block inline (URL y=554 + local path y=651 at 1280×720; fully visible at 1440×900), `On/Off` summary pill (`stage39-proof-5`, `stage39-proof-7`) |
| 6 | `/settings/files-repos` | Same block at TOP of tab; `Enabled/Disabled` status line (`stage39-proof-6`) |
| 7 | Settings search "stealth" | 1 result found, jumps to `project-docs-repo-url-input` with scroll+ring |
| 8 | Type docs URL → Save Configuration | Toast "Project configuration saved successfully"; header pill flipped `Docs Off` → `Docs On` (green); `docs-repo-status` shows the saved URL (`stage39-proof-9`) |
| 9 | `/explorer` (FILES & REPO) | **New:** `📚 DOCS ON` chip visible in header quick actions; click → `#/settings/files-repos` with Enabled status showing the saved URL (`stage39-proof-10`) |
| 10 | Phone 390×844 `/` | Header `Docs Off` pill visible in Row B (`stage39-proof-8`) |

## Where to find it (after deploy + hard refresh)

- Persistent header pill `📚 Docs On/Off` (all boards, except monitor/system-settings which hide header)
- **FILES & REPO tab:** `📚 DOCS On/Off` chip in the top header actions (NEW this stage) → jumps to Settings → Files & Repos
- Project Settings → **Project** tab: **Separate Docs Repository** block editable inline (URL + local path)
- Project Settings → **Files & Repos** tab: same block at top (first viewport), with `Enabled…` status line when set
- Create/Adopt dialogs: `Advanced options: separate docs repo` visible without expanding anything; local path defaults to `<project>-kainbain-docs`
- Settings → Search: type `separate`, `docs repo`, or `stealth` → jumps to `project-docs-repo-url-input` with scroll+ring
- First-run screen: `Stealth mode? …` hint always visible above the fold

## Non-goals / handoff

- Docs move semantics (existing docs stay where they are; only new work goes to docs repo) are documented in UI copy and `site-docs/separate-docs-repo.md` — no code change this stage.
- No backend Docker redeploy in this runner-work (no `kainbain` compose stack listening). The next `deploy.sh --prod` (merge/deploy stage) will build from this HEAD and push `kainbain-frontend:1.0.0-<sha>`; hard-refresh the browser after it lands.

## Branch state for next stage

- `git rev-list --left-right --count origin/main...HEAD` = 0/54 after this commit (53 + this fix/docs commit)
- `git merge-tree --write-tree origin/main HEAD` exit 0, `git ls-files -u` 0 → conflict-free, ready for merge stage
