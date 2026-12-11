# Fix verification — "Cant see settings in the Ui" (stage 47, 2026-12-11)

## Stage goal

Make sure this task branch is up to date with main and is without merge
conflicts, and that the separate-docs-repo (stealth mode) settings are
visible in the UI (especially on import/create and in project settings).

## Branch state (observed this stage)

- `git fetch origin main` → ok. `git rev-list --left-right --count
  origin/main...HEAD` → **0 behind / 62 ahead**.
- `git ls-files -u | wc -l` → **0** unmerged paths.
- `git merge-tree --write-tree origin/main HEAD` → exit **0** (no conflicts).
- No merge needed: the branch is current and conflict-free.

## What I found in the live UI (real browser, :3100)

I drove the live instance with agent-browser (Chromium) and screenshotted
it. Screenshots: `stage47-live-create-dialog.png`,
`stage47-live-adopt-dialog.png`. Findings, observed:

- The fields ARE rendered in the live build (Create dialog, Adopt dialog,
  Project Settings → Project tab and Files & Repos tab, header pill,
  explorer chip, System Settings pointer banner).
- BUT the deployed image is `1.0.0-724032d6`, which predates the stage-45
  rename. The reviewer therefore sees:
  - Dialog heading **"ADVANCED OPTIONS: SEPARATE DOCS REPO"** — which reads
    as hidden/optional and is the label most likely to be skipped.
  - Header pill **"Docs Off"** (does not name the setting).
- The nginx `Cache-Control: no-store` guard for the app shell is already
  present in the live config (verified via live response headers), so a
  hard refresh picks up new bundles.

## Code change this stage

- [Header.jsx](../../../../frontend/src/components/layout/Header.jsx): removed
  the duplicated "Separate Docs Repository (optional)" paragraph that wrapped
  `DocsRepoFields` in both the Create and Adopt dialogs. `DocsRepoFields`
  already renders that heading, so it rendered twice (visible in the
  pre-fix screenshot). It now renders once. No behaviour change.

## Verification (all observed this stage)

- Focused suites (Header, ProjectSettings, PathsAndReposSection,
  ProjectBasicsSection, ProjectExplorer) → **5 files, 177 tests passed**
  (before and after the edit).
- Fresh production build `npm run build --prefix frontend` → green
  (3.90s). Bundle: "Separate Docs Repository (optional)" ×2,
  "ADVANCED OPTIONS" ×0.
- Served the HEAD build locally (`vite preview`) and screenshotted it with
  a real browser: `stage47-head-create-dialog-after-fix.png` shows the
  Create dialog with a single "SEPARATE DOCS REPOSITORY (OPTIONAL)" heading
  and URL + local-path fields in the first viewport, plus the header
  "Docs Repo Off" pill. `stage47-head-create-dialog.png` is the same screen
  before this stage's de-duplication.

## Where to find it (after merge + deploy — plain navigation)

- Project dropdown → "+ NEW PROJECT" or "+ ADD EXISTING PROJECT…":
  "Separate Docs Repository (optional)" block directly after Project
  Name / Project Directory (first viewport, no disclosure to open).
- Header: persistent "📚 Docs Repo Off" pill → Project Settings → Files & Repos.
- Project Settings → Project tab (default): editable block.
- Project Settings → Files & Repos tab: same block at the top with status.
- FILES & REPO tab: "📚 Docs Repo Off" chip in header actions.
- Settings search: `separate`, `docs repo`, `stealth`.
- System Settings: green pointer banner to Project Settings → Files & Repos.
- First-run screen: "Stealth mode? …" hint.

## Reviewer note

The live :3100 instance still serves the `724032d6` build with the old
"ADVANCED OPTIONS" heading. The always-visible, correctly named UI ships
after this branch is merged and redeployed; that step belongs to the merge
stage, not this one. Redeploying shared infra from a task branch is out of
scope for this working-directory change, so I did not do it.
