# Fix verification — "Cant see settings in the Ui" (stage 46, 2026-12-10)

## Stage goal

Make sure this task branch is up to date with main without merge conflicts,
and that the separate-docs-repo (stealth mode) settings are visible in the UI.

## Branch state (observed this stage)

- `git fetch origin main` → ok. `git rev-list --count HEAD..origin/main` → **0**
  behind; `origin/main..HEAD` → **61** ahead.
- `git ls-files -u | wc -l` → **0** unmerged paths.
- `git merge-tree --write-tree origin/main HEAD` → exit **0** (no conflicts).
- Working tree clean apart from this report (frontend/dist is build output).

## UI visibility audit (source + fresh bundle, observed)

- Header: persistent `📚 Docs Repo On/Off` pill with tooltip and deep-link to
  Project Settings → Files & Repos ([Header.jsx](../../../../frontend/src/components/layout/Header.jsx)).
- Explorer: `📚 Docs Repo On/Off` chip in FILES & REPO header actions
  ([ProjectExplorer.jsx](../../../../frontend/src/components/explorer/ProjectExplorer.jsx)).
- Create and Adopt dialogs: "Separate Docs Repository (optional)" block rendered
  unconditionally — the collapsed `createAdvancedOpen` / `adoptAdvancedOpen`
  disclosure is gone (0 occurrences in the shipped bundle).
- Project Settings: editable block on both the Project tab
  ([ProjectBasicsSection.jsx](../../../../frontend/src/components/settings/ProjectBasicsSection.jsx))
  and at the top of Files & Repos
  ([PathsAndReposSection.jsx](../../../../frontend/src/components/settings/PathsAndReposSection.jsx)).
- Extra pointers: first-run `Stealth mode? …` hint, System Settings green
  banner to `#/settings/files-repos`, TabNavigator description names the
  separate docs repo under Files & Repos.
- Fresh production build (`npm run build --prefix frontend`, 3.87s, green):
  bundle contains `Separate Docs Repository` ×15 and `Docs Repo` ×24;
  `Advanced options: separate docs repo` ×0; collapsed-advanced flags ×0.

## Tests (observed this stage)

- Focused suites (Header, ProjectExplorer, ProjectSettings,
  PathsAndReposSection, ProjectBasicsSection) → **5 files, 177 tests passed**.

## Note for the reviewer

The live instance serves the `main` build, where the setting sits behind a
collapsed "Advanced options" disclosure — that is why the settings were not
seen. The always-visible UI above ships only after this branch is merged and
redeployed; that step belongs to the merge stage, not this one.
