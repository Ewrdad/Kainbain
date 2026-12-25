# Stage 63 verification — settings visible in UI + branch synced with main

Feedback addressed: "Cant see settings in the Ui"

## Branch sync (stage goal)

- `git fetch origin --prune`
- `git rev-list --left-right --count origin/main...HEAD` → `0  80`
  (0 behind, 80 ahead — up to date with `origin/main`, nothing to merge)
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free)
- No product-code change this stage; proof + redeploy verification only.

## Live deployment checked

- `kainbain-frontend-1` runs `ewrdad/kainbain-frontend:1.0.0-stage62-8c3170e9`
  (built from this branch's HEAD `8c3170e9`).
- `https://kainbain.home/` and `http://127.0.0.1:3100/` serve the identical
  bundle (`/assets/index-kWbIEHYS.js`); the shell is served with
  `Cache-Control: no-store` (see `frontend/nginx.conf`), so returning
  browsers cannot be pinned to a pre-fix bundle.

## Fresh real-browser probe (this stage, headless Chromium via CDP)

Settings tab (`aria-label="Settings"`, visible text "⚙️Settings") measured
visible at every width: 1440 (x=699,w=105), 1280, 1024, 900 (wrapped row),
768, 390 (x=255,right=346), 320 (x=8,w=91).

Click-through at 1440×900 with a project selected:

- Header SETTINGS tab → Project Settings landing shows the
  "SEPARATE DOCS REPOSITORY — OFF" block with URL + local-path fields
  in the first viewport (fields at y=450/547 of 900).
  Screenshot: `stage63-live-settings-1440.png`
- Phone width 390: SETTINGS tab fully visible in the header.
  Screenshot: `stage63-live-390.png`
- Create New Project dialog at 1280×720: "Docs Repository URL (optional)"
  field at y=277, in viewport. Screenshot: `stage63-live-create-720.png`
- Add Existing Project (adopt/import) dialog at 1280×720: docs URL field
  at y=338 and local-path field at y=473, both in viewport.
  Screenshot: `stage63-live-adopt-720.png`
- Project dropdown footer advertises the Separate Docs Repository option
  in both dialogs (stealth mode).

## Tests

Focused frontend suites (Header, TabNavigator, ProjectMenu,
OnboardingEmptyState, ProjectSettings, PathsAndReposSection,
ProjectBasicsSection, SystemSettingsContent, projectSettingsSearch,
Modal, ProjectExplorer): **11 files, 262 tests passed**.

## Note for the reviewer

If the settings still cannot be seen, check the address bar: this branch's
frontend is deployed at https://kainbain.home/ (tag
`1.0.0-stage62-8c3170e9`). A different host/port serving `main` will not
show these changes until the branch merges.
