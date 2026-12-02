# Fix verification — "Cant see settings in the Ui" (stage 40, 2026-12-02)

## Stage goal

Make sure this task branch is up to date with main and is without merge conflicts,
and that the separate-docs-repo settings are visible in the UI (especially on import/create and in project settings).

## What this stage did (observed, not inferred)

- Branch sync: `git fetch origin main`
  - `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 54 ahead** (merge-base `84b32e29` runner 0.2.7 — HEAD already contained the stage-38 merge `02aaf1ca`)
  - No merge needed this stage (already current; nothing new on origin/main).
  - `git merge-tree --write-tree origin/main HEAD` → exit 0
  - `git ls-files -u | wc -l` → **0** (no unmerged paths)
  - Product diff vs `origin/main` (`frontend/src`, `api/projectStore.js`, `runner/`) is the separate-docs-repo feature plus this stage's one-line nginx fix; `frontend/nginx.conf` is byte-identical to main before this stage's edit (clean apply, no conflict).
- Fresh production build: `npm run build --prefix frontend` → green (5.60s, vite, mermaid bundled OK)
  - Bundle: `frontend/dist/assets/index-BwQjpmK_.js` (1,424.38 kB)
  - String counts (grep -o on bundle): `Separate Docs Repository` × **13**, `header-docs-repo-pill` × **1**, `explorer-docs-repo-chip` × **1**, `Advanced options: separate docs repo` × **2**, `onboarding-docs-repo-hint` × **1**, `system-settings-docs-repo-pointer` × **1**, `project-menu-docs-repo-hint` × **1**, `project-docs-repo-url-input` × **8**.
- **Real-browser verification from the fresh build** (Playwright headless Chromium, one human-visible action per check, screenshots pixel-inspected — `stage40-proof-*.png` in this folder):
  - Fresh API on `:3100` with throwaway `PROJECTS_ROOT`/`NOTES_SPACE_ROOT` so the served bundle is exactly what a reviewer loads. First half (first-run + dialogs + dropdown) ran with zero projects; a real project was then registered via `POST /projects/register` (local git repo) and the second half re-ran against it. The throwaway API was stopped afterwards (`curl` → connection refused).
- **One real mechanism found and fixed — the app shell could be HTTP-cached across redeploys:**
  - `frontend/nginx.conf` set **no Cache-Control on `/`** (only `/assets/` had `public, immutable`). nginx serves `index.html` with `Last-Modified` and no freshness directive, so browsers apply heuristic caching: after a redeploy, a returning browser could keep loading the *previous* hashed bundle indefinitely — i.e. the newest settings stay invisible until a manual hard-refresh. Every prior stage report ended with "hard-refresh (Ctrl/Cmd+Shift+R)" for exactly this reason.
  - Fix (`frontend/nginx.conf`, `location /`): `add_header Cache-Control "no-store" always;` with an explanatory comment. `/assets/` keeps its immutable 7d caching (hashed filenames); API routes are matched by the earlier regex location and are unaffected. `nginx -t` was not available in this environment to syntax-check, but the directive is a single standard `add_header` line inside the existing location block.
  - The backend path was checked too and is fine: `GET /` returns `cache-control: public, max-age=0` + ETag (`api/index.js` `@fastify/static`), forcing revalidation — no backend change needed.
  - No frontend source change this stage: the first probe's failures (header pill / save round-trip / explorer chip) were all probe artefacts — `POST /projects` 400s without a `gitUrl` (D11), so no project existed and every project-gated surface correctly hid. Once a real project was registered, all checks passed without touching product code.

## Evidence (observed this attempt, real browser, fresh build)

- Frontend suite: `npx vitest run` (frontend) → **368 files, 5115 passed** (51.22s, 0 failures)
  - Targeted: `Header.test.jsx` + `ProjectSettings.test.jsx` + `PathsAndReposSection.test.jsx` + `ProjectExplorer.test.jsx` + `OnboardingEmptyState.test.jsx` + `projectSettingsSearch.test.js` → **6 files, 190 passed**
- API docsRepo surface: `npx vitest run project/docsRepo.test.js routes/projects.docsRepo.test.js projectStore.barrel.test.js` (api) → **36 passed** (5.94s)
- Live-DOM proofs from the fresh build (Playwright, headless Chromium, 1440×900):

| # | Route / action | Observed result |
|---|---|---|
| 1 | `/` fresh (no projects) | `onboarding-docs-repo-hint` visible above the fold (y=602): "Stealth mode? Both Create and Adopt Existing… offer a Separate Docs Repository (optional)…" (`stage40-proof-1`) |
| 2 | `/` → Create New Project | `Advanced options: separate docs repo` block in first viewport; `#docs-repo-url-input` y=381 + `#docs-repo-local-path-input` y=515 (`stage40-proof-2`) |
| 3 | `/` → Adopt Existing… | Same block directly after Project Directory; `#docs-repo-url-input` y=383 (`stage40-proof-3`) |
| 4 | Project dropdown | `project-menu-docs-repo-hint` visible: "Both dialogs include an optional Separate Docs Repository…" (`stage40-proof-4`) |
| 5 | `/` with project → header | `📚 Docs Off` pill visible (`data-testid="header-docs-repo-pill"`, `data-state="off"`) (`stage40-proof-5`) |
| 6 | Header pill click | Navigates to `#/settings/files-repos`; `docs-repo-status` shows Disabled line (`stage40-proof-6`) |
| 7 | `/settings/project` | Editable `Separate Docs Repository` block inline; URL input editable at y=554 (`stage40-proof-7`) |
| 8 | Settings search "stealth" | Result shown in page text (`stage40-proof-8`) |
| 9 | Type docs URL → Save Configuration | Status flips to `Enabled — KainBain docs and state live in https://git.example.com/me/probe-kainbain-docs.g…` (`stage40-proof-9`) |
| 10 | `/explorer` (FILES & REPO) | `📚 Docs On` chip (`explorer-docs-repo-chip`, `data-state="on"`); click → `#/settings/files-repos` (`stage40-proof-10`) |
| 11 | `/system-settings` | `system-settings-docs-repo-pointer` present — notes the setting is per-project with a route to Project Settings (`stage40-proof-11`) |

## Where to find it (after merge + deploy — no hard-refresh needed)

- Persistent header pill `📚 Docs On/Off` (all boards when a project is selected) → Project Settings → Files & Repos
- **FILES & REPO tab:** `📚 DOCS On/Off` chip in the top header actions → jumps to Settings → Files & Repos
- Project Settings → **Project** tab: **Separate Docs Repository** block editable inline (URL + local path)
- Project Settings → **Files & Repos** tab: same block at top (first viewport), with `Enabled…` status line when set
- Create/Adopt dialogs: `Advanced options: separate docs repo` visible without expanding anything
- Settings → Search: type `separate`, `docs repo`, or `stealth` → jumps to `project-docs-repo-url-input`
- First-run screen: `Stealth mode? …` hint above the fold
- After this stage's `no-store` deploy, the new bundle is picked up on plain navigation — if you still see the old UI after redeploy, you are on an older deployment (the feature ships on this branch, not yet on `main`).

## Non-goals / handoff

- One-click "Found on disk" adoption still registers with no docs repo by design (it is the only import path without a settings dialog); the list carries a hint pointing to **Adopt Existing…** for the docs-repo option, and the same setting can be added afterwards in Project Settings. No code change.
- One docs repo per project; existing docs are left in place when switching on (only new work moves). See `site-docs/separate-docs-repo.md` — no code change this stage.
- The deploy step (`deploy.sh --prod` / compose rebuild) runs at the merge stage, not in this runner-work environment.

## Branch state for next stage

- `git rev-list --left-right --count origin/main...HEAD` = 0/54 (54 = stage-39 HEAD 53 + this fix; this stage's changes are uncommitted in the working tree — the engine commits stage output as `kainbain-runner` per history)
- `git merge-tree --write-tree origin/main HEAD` exit 0, `git ls-files -u` 0 → conflict-free, ready for merge stage
- Working-tree changes this stage: `frontend/nginx.conf` (M) + `stage40-proof-*.png` (11 new) + this report
