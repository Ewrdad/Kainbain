# Stage 49 — "Cant see settings in the Ui" (again)

## What was actually wrong this time

The Separate Docs Repository fields themselves were already visible and
verified in a real browser against live :3100 (Settings tab landing shows a
"📚 SEPARATE DOCS REPOSITORY — OFF" block with URL + local-path inputs
immediately under Project Name; Files & Repos tab shows the same block at
the top). The remaining undiscoverable surface was the header **System
menu** (☰ top-right): hunting for "settings" there offered only
**System Settings** — there was no Project Settings entry at all, so the
per-project docs-repo setting could not be found from the one menu whose
job is settings access.

## Fix

- `frontend/src/components/layout/Header.jsx` — `getSystemMenuItems` gains a
  `project-settings` entry directly above System Settings:
  "Project Settings — Stealth mode: private repo for KainBain state,
  paths & repos" (shortcut `3`, matching the Settings tab hint). Its
  onClick deep-links via the existing navigation facade:
  `setView('settings', { section: 'files-repos' })`, landing on
  `#/settings/files-repos` where the Separate Docs Repository block is
  first on the tab.
- `frontend/src/components/layout/Header.test.jsx` — new focused test:
  the entry exists, is labelled/described as stealth docs-repo settings,
  closes the menu, and calls `setView('settings', { section: 'files-repos' })`.
  Observed failing before the fix (`expected undefined to be defined`),
  passing after.

## Verification (this session)

- Focused tests: Header + ProjectSettings + PathsAndReposSection +
  ProjectBasicsSection — **154 passed** (4 files).
- ESLint on the two changed files: 0 errors (2 pre-existing
  object-injection warnings on untouched lines 165/258).
- Real-browser proof against this worktree's vite dev server (not the
  docker image): opened the ☰ System menu, clicked "Project Settings",
  landed on `#/settings/files-repos` with the Files & Repos tab selected
  and the Separate Docs Repository URL input present in the first
  viewport. Screenshots: `menu-open.png`, `menu-project-settings.png`
  in this folder.
- Branch sync: fetched `origin/main`; branch is 0 behind (merge-tree
  clean, no conflicts) — rechecked at commit time.
