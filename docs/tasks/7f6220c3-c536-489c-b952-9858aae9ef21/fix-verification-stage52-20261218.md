# Stage 52 — "Cant see settings in the Ui" (again) + branch sync

## Branch state (observed this stage)

- `git fetch origin` → ok. `git rev-list --left-right --count
  origin/main...HEAD` → **0 behind / 68 ahead** before this stage's commits.
- `git merge-tree --write-tree origin/main HEAD` → exit **0** (no conflicts).
- No merge needed: the branch is current with `origin/main` (`8e9e2c20`)
  and conflict-free. Rechecked again at commit time.

## Root cause (observed live this stage, before the fix)

Driving the live `:3100` UI in a real browser at several widths showed the
stage-51 build mostly worked — SETTINGS was labelled at 900px/390px — but
the one persistent docs-repo affordance was still not fully visible:

- At **900px** the header "Docs Repo Off" pill (then inside the scrollable
  tab row) was clipped mid-word to a bare **"Docs"** at the scroll edge.
  A reviewer hunting for the docs-repo setting saw a truncated mystery
  chip, not a labelled control.
- The live frontend container was also **not compose-managed**: it was a
  hand-created container (`ewrdad/kainbain-frontend:1.0.0-840b4d1e`)
  while the live compose file (`~/apps/kainbain/docker-compose.yml` +
  `.env`) pinned the frontend to the main-branch image
  `1.0.0-8e9e2c20`. Any `docker compose up` would recreate the frontend
  from main — with none of this branch's docs-repo UI at all — which is
  why the complaint kept recurring after each hand-deploy.

## Fix (commit `f867fd5f`)

- `frontend/src/components/layout/Header.jsx` — the Separate Docs
  Repository pill moved out of the scrollable tab row into the pinned
  right-controls cluster (`data-testid="header-pinned-controls"`,
  `shrink-0`, always fully visible next to MENU). Same click target
  (`setView('settings', { section: 'files-repos' })`), same On/Off state.
- `frontend/src/components/layout/Header.test.jsx` — new guard test:
  the pill must not be inside `header-tab-row` and must be inside
  `header-pinned-controls`. Observed failing pre-fix (pinned cluster
  absent / pill in tab row), passing after.

## Verification (this session)

- Focused tests: Header + TabNavigator + ProjectSettings +
  PathsAndReposSection + ProjectBasicsSection → **161 passed** (5 files).
- ESLint on the two changed files: 0 errors (2 pre-existing
  object-injection warnings on untouched Header lines 165/262).
- Deployed **through compose this time**: built
  `ewrdad/kainbain-frontend:1.0.0-f867fd5f`, set
  `KAINBAIN_FRONTEND_TAG=1.0.0-f867fd5f` in `~/apps/kainbain/.env`,
  removed the hand-created frontend container (and the conflicted
  stage-51 compose attempt's orphans), then `docker compose up -d` in
  `~/apps/kainbain`. `kainbain-frontend-1` is now compose-managed on the
  branch image; backend recreated healthy, `GET /status` → `ok`.
  Live bundle `assets/index-2H9EVEVf.js` contains
  `header-pinned-controls` + `header-docs-repo-pill`.
  (Note: a bare `redeploy.sh --frontend` without `--tag` would re-pin
  from the release manifest — i.e. main. The durable home for this UI
  remains merging this branch and publishing; until then the compose
  `.env` pin above keeps the live UI on this branch.)
- Real-browser proof against live `:3100` (screenshots in this folder):
  - `stage52-900-board.png` — at 900px the header reads ORCHESTRATOR /
    FILES & REPO / **SETTINGS** and the pinned pill reads **"Docs Repo
    Off" in full** (before this stage: clipped to "Docs"); MENU labelled.
  - `stage52-390-board.png` — phone width: Row A shows project +
    "Docs Repo Off" + MENU fully visible; SETTINGS labelled in tab row.
  - `stage52-1440-board.png` — desktop unchanged, pill pinned right.
  - `stage52-900-settings.png` — SETTINGS tab landing shows the
    SEPARATE DOCS REPOSITORY block (URL + local-path inputs) first.

## Where to find it (live now at :3100)

Hard-refresh the UI (app shell is `Cache-Control: no-store`) and look at
the header: labelled **SETTINGS** tab at every width, the pinned
**Docs Repo On/Off** pill top-right, or MENU → Project Settings. The
Separate Docs Repository block is first on the Project Settings landing
tab, at the top of Files & Repos, and always-visible in the
Create/Adopt project dialogs.
