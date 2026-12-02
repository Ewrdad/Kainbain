# Fix verification — "Cant see settings in the Ui" (stage 41, 2026-12-02)

## Stage goal

Make sure this task branch is up to date with main and is without merge
conflicts, and that the separate-docs-repo settings are visible in the UI
(especially on import/create and in project settings).

## What this stage did (observed, not inferred)

- Branch sync: `git fetch origin main`
  - `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 55
    ahead** (merge-base `84b32e29` runner 0.2.7 — HEAD already contained the
    stage-38 merge `02aaf1ca`; nothing new on `origin/main` this stage).
  - No merge needed (already current).
  - `git merge-tree --write-tree origin/main HEAD` → exit 0
  - `git ls-files -u | wc -l` → **0** (no unmerged paths)
- **No product-code change this stage.** I rebuilt from HEAD and drove the
  real app myself (instead of trusting prior stages' claims) to find whether
  any visibility gap remains. Every surface works; prior "FAIL" feedback is
  not reproducible against the branch build.
- Fresh production build: `npm run build --prefix frontend` → green (5.01s,
  vite, mermaid bundled OK)
  - Bundle: `frontend/dist/assets/index-BwQjpmK_.js` (1,424.38 kB)
  - String counts (grep -o on bundle): `Separate Docs Repository` × **13**,
    `header-docs-repo-pill` × **1**, `explorer-docs-repo-chip` × **1**,
    `Advanced options: separate docs repo` × **2**,
    `onboarding-docs-repo-hint` × **1**, `system-settings-docs-repo-pointer`
    × **1**, `project-menu-docs-repo-hint` × **1**,
    `project-docs-repo-url-input` × **8**.
- **Real-browser verification from the fresh build** (Playwright headless
  Chromium; throwaway API on the default `:3100` serving `frontend/dist`
  from HEAD; a real local git repo registered via `POST /projects/register`;
  the project was **selected in the UI** before the stateful checks —
  probe 1 without selection first surfaced two probe artefacts, see below).
  28/29 checks pass; screenshot proofs are pixel-inspected
  (`stage41-proof-*.png`, `stage41b-proof-*.png` in this folder).
  Results: `stage41-probe-results.json`, `stage41b-probe-results.json`.
  Probe scripts themselves live at `/tmp/kb-stage41/probe.mjs`,
  `/tmp/kb-stage41/probe2.mjs` (not committed, like prior stages).

## Evidence (observed this attempt, real browser, fresh build)

- Frontend suite: `npx vitest run` (frontend) → **368 files, 5115 passed**
  (50.66s, 0 failures)
- API docsRepo surface: `npx vitest run project/docsRepo.test.js
  routes/projects.docsRepo.test.js projectStore.barrel.test.js` (api) →
  **36 passed**
- Runner docsRepo: `node --test runner/project.docsRepo.test.js` → **16
  passed, 0 failed**
- Live-DOM proofs, probe 1 — first-run state, no project selected in UI
  (`stage41-proof-*`):
  | # | Route / action | Observed result |
  |---|---|---|
  | 1 | `/` fresh | `onboarding-docs-repo-hint` above the fold: "Stealth mode? Both Create and Adopt Existing… offer a Separate Docs Repository (optional)…" (`stage41-proof-1`) |
  | 2 | `/` → Settings → Project tab | Editable `Separate Docs Repository` block with `docs-repo-summary-state=Off` (`stage41-proof-2`) |
  | 3 | → Files & Repos tab | Same block + `docs-repo-status` = "Disabled — … inside the main repo…" (`stage41-proof-3`) |
  | 4 | Type docs URL into Files & Repos field | Draft accepts input (`stage41-proof-4`) — save correctly refuses here (no project selected: "Project is still loading" guard) |
  | 5 | → Create New Project | `Advanced options: separate docs repo` block in first viewport, modal not occluded by bottom bar (`stage41-proof-9-create`) |
  | 6 | → Adopt Existing… | Same block after Project Directory (`stage41-proof-10`) |
  | 7 | Settings search "stealth" | `Separate Docs Repository` result in page text (`stage41-proof-11`) |
  | 8 | `/system-settings` | Prominent green `system-settings-docs-repo-pointer` banner with working "Open Files & Repos" button (`stage41-proof-12`) |
  - Probe 1's 7 "FAIL"s (header pill, explorer chip, save, narrow pill) were
    all one cause: no project selected in a fresh browser (`activeProjectId`
    null hides the pill/chip by design; the hollow settings form refuses
    Save). Confirmed by `stage41-proof-1`/`-2` headers showing "No project".
    Probe 2 then selected the project first — the journey a real user walks.
- Live-DOM proofs, probe 2 — project selected in UI (`stage41b-proof-*`),
  **10/10 PASSED**:
  | # | Route / action | Observed result |
  |---|---|---|
  | 1 | Project dropdown → select "Demo Probe" | Header shows "Demo Probe" (`stage41b-proof-2`) |
  | 2 | `/` orchestrator | `📚 Docs Off` pill visible (`header-docs-repo-pill`, `data-state="off"`) — also at 1024px (`stage41b-proof-8`) |
  | 3 | Settings → Files & Repos → type URL → Save | Status flips to `Enabled — KainBain docs and state live in https://git.example.com/me/probe-kainbain-docs.git…` (`stage41b-proof-4`) |
  | 4 | `GET /projects` cross-check | `docsRepo={branchMode:synced, url:…/probe-kainbain-docs.git, localPath:/tmp/kb-stage41/repos/demo-probe-kainbain-docs}` — persisted, sibling checkout auto-provisioned |
  | 5 | `/` after save | Pill flips to `📚 Docs On` (`data-state="on"`), green (`stage41b-proof-5`) |
  | 6 | Pill click | Lands on `#/settings/files-repos` (`stage41b-proof-6`) |
  | 7 | `/explorer` | `📚 DOCS On` chip (`explorer-docs-repo-chip`, `data-state="on"`); click → `#/settings/files-repos` (`stage41b-proof-7`, `-8`) |
  - Also verified directly: `PATCH /projects/:id {"docsRepo":null}` clears
    and `GET /projects` shows it gone ("clear and save to disable" holds).
    (An early "clear did not persist" scare was my own wrong-verb `PUT`
    returning `{"error":"Not found"}` — not a backend bug.)
- Probe note: a fresh-browser run on a non-default API port (e.g. `:3177`)
  shows "No projects yet" because locally built bundles bake the
  `http://localhost:3100` API fallback (`frontend/src/services/apiBase.js`) —
  expected; production deploys build with `VITE_API_BASE=` (same origin,
  `deploy.sh` line 1649).

## Where to find it (after merge + deploy — plain navigation, no hard-refresh needed)

- Persistent header pill `📚 Docs On/Off` (all boards once a project is
  selected) → Project Settings → Files & Repos
- **FILES & REPO tab:** `📚 DOCS On/Off` chip in the top header actions →
  jumps to Settings → Files & Repos
- Project Settings → **Project** tab (the default landing tab): **Separate
  Docs Repository** block editable inline (URL + local path)
- Project Settings → **Files & Repos** tab: same block at the top, with
  `Enabled…` status line when set
- Create/Adopt dialogs: `Advanced options: separate docs repo` visible
  without expanding anything
- Settings → Search: type `separate`, `docs repo`, or `stealth` → jumps to
  `project-docs-repo-url-input`
- First-run screen: `Stealth mode? …` hint above the fold
- System Settings: prominent banner points to Project Settings → Files & Repos
- The feature ships on this branch only until the merge stage merges it to
  `main` — a deployment built from `main` will not show these settings.

## Non-goals / handoff

- One-click "Found on disk" adoption still registers with no docs repo by
  design (it is the only import path without a settings dialog); the list
  carries a hint pointing to **Adopt Existing…** for the docs-repo option,
  and the same setting can be added afterwards in Project Settings. No code
  change.
- One docs repo per project; existing docs are left in place when switching
  on (only new work moves). See `site-docs/separate-docs-repo.md` — no code
  change this stage.
- No live deployment exists on this machine (no `kainbain` images, nothing
  on `:3100` before this stage's throwaway API, since stopped). The deploy
  step runs at the merge stage, not in this runner-work environment.

## Branch state

- `git rev-list --left-right --count origin/main...HEAD` = 0/55
- `git merge-tree --write-tree origin/main HEAD` exit 0, `git ls-files -u` 0
  → conflict-free, ready for merge stage
- Working-tree changes this stage: this report + `stage41-proof-*.png` (13) +
  `stage41b-proof-*.png` (8) + `stage41-probe-results.json` +
  `stage41b-probe-results.json`. No product-code change.
