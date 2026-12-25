# Stage 74 verification — "Cant see settings in the Ui"

## What was still wrong

Stages 56–73 fixed the board, the phone task inspector, the
observability headers, and the ErrorBoundary fallback one surface at a
time. A fresh live audit this stage (headless Chromium, every route at
desktop 1440 and phone 390, plus landscape 844×390, scrolled board, and
the task-detail/review/survey/login pages) found the one remaining
headerless surface with **no labelled Settings affordance anywhere**:

- **System Settings** (`#/system-settings`, and its popout window):
  `shouldShowGlobalHeader('system-settings')` hides the global header,
  and the screen's own header carried only Back + title (+ Close in the
  popout). The only route to Project Settings was a mid-page banner
  button labelled "OPEN FILES & REPOS" — invisible to anyone scanning
  the header for "Settings", and the reason the complaint kept
  recurring after every earlier stage passed its own surface.

Also found: the stage73 commit (`39fd3225`, ErrorBoundary fallback
link) had again been lost from the branch by a reset to
`origin/kb/7f6220c3-...` after it was deployed live (live was serving
the stage73 image while the branch reverted to stage72). Restored by
cherry-pick onto this branch (`5ccc2f4d`), same failure mode as
stage72 documented.

## Fix this stage

- [`SystemSettingsContent.jsx`](../../../frontend/src/components/settings/SystemSettingsContent.jsx):
  the header now carries a labelled `⚙ Project Settings` button
  (`system-settings-project-settings-button`, 44px, `min-h-[44px]`)
  deep-linking to `#/settings/files-repos` — the separate-docs-repo
  fields — mirroring the observability/inspector pattern and the
  existing banner. Works in the popout too (no context dependency).
- Restored the lost stage73 ErrorBoundary fix onto the branch.
- Rebuilt and redeployed the frontend from this branch so live ==
  branch: image `ewrdad/kainbain-frontend:1.0.0-stage74`
  (bundle `index-CDh4JQkt.js`, API range `>=1.0.0 <2.0.0` baked),
  served by `kainbain-frontend-1` on `https://kainbain.home/`;
  backend healthy on its existing image (`1.0.0-8e9e2c20`).

## Fresh live proof (stage74, real clicks + hit-testing)

Every route now reports a visible, hittable Settings affordance at
desktop and phone: board, settings, system-settings (new button,
164×44px), observability, explorer, docs, retrospective,
accessibility, task-detail, task-review, task-survey, login;
plus landscape, scrolled board, and phone inspector states
(`stage74-proof/` screenshots inspected). Real click on the new
System Settings header button at 390px navigates to
`#/settings/files-repos` with the separate-docs-repo URL field
present (`stage74-phone-after-click-files-repos.png`).

## Tests

- Focused vitest (SystemSettingsContent, SystemSettingsPage,
  ErrorBoundary, Header, headerVisibility, ObservabilityDashboard,
  MobileMonitorView, TaskDetailOverlay, ProjectSettings):
  **330 tests passed** (9 files), including the new
  header-shortcut test in `SystemSettingsContent.test.jsx`.

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 93`
  (0 behind, no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0
  (conflict-free).
