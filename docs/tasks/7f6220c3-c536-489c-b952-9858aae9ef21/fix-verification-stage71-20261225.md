# Stage 71 verification — "Cant see settings in the Ui"

## Root cause found this stage (previous stages probed only the board)

Stages 56–70 verified the board header at 320–1440px and it is correct
there. The missed surface: **opening a task on a phone**. The task
inspector (`TaskDetailOverlayContent`) is `fixed inset-0 z-50` below
`md`, so it covers the entire viewport **including the global header
and its pinned Settings button**. Inside the inspector there was no
Settings affordance at any width — the only exits were the expand and
close icons. On a phone, the natural place a reviewer examines a stage
(the task view) is exactly where Settings vanished.

Fresh CDP probe of the stage70 live bundle (`index-BrVneUfC.js`) at
390px, real mouse click on a task card:

- `header-settings-button` rect existed but `elementFromPoint` at its
  centre hit the inspector's own header — `hitItself: false`.
- Screenshot `stage71-proof/stage70-phone-inspector-no-settings.png`:
  full-screen inspector, no Settings anywhere.

## Fix

`frontend/src/components/tasks/TaskDetailOverlayContent.jsx`: labelled
`⚙️ Settings` button (`data-testid="task-inspector-settings-button"`,
visible word at every width, 44px tall) in the inspector header action
cluster. Click closes the inspector and navigates to Project Settings →
Files & Repos (`setView('settings', { section: 'files-repos' })`),
where the separate-docs-repo fields live — same target as the header
Docs Repo pill.

Desktop is unaffected visually beyond the extra button (the panel
already sits below the visible global header there).

## Tests

- New regression test in `TaskDetailOverlay.test.jsx`: inspector header
  carries the labelled button; click calls `onClose` once and
  `setView('settings', { section: 'files-repos' })`. Written first and
  observed failing (button absent), then passing after the fix.
- `TaskDetailOverlay.test.jsx` + `.pace.test.jsx`: 65 passed.
- `Header.test.jsx` + `TabNavigator.test.jsx` + `ProjectSettings.test.jsx`:
  145 passed.
- ESLint on both changed files: clean.

## Live proof (stage71 bundle `index-aHI7nBCn.js`, deployed to kainbain.home)

Fresh headless Chromium (new profile), 390px, real CDP mouse clicks:

- Board → tap task card → inspector settings button measured
  103×44px at (175,16), in viewport, `elementFromPoint` hits the
  button itself; screenshot `stage71-proof/phone-inspector-settings.png`
  shows the labelled ⚙ SETTINGS button in the inspector header.
- Real click on it → hash `#/settings/files-repos`, page contains
  "SEPARATE DOCS REPOSITORY URL" fields
  (`stage71-proof/phone-after-inspector-settings-click.png`).

Deploy: frontend image `ewrdad/kainbain-frontend:1.0.0-stage71-uncommitted`
built from this branch (`frontend/Dockerfile`, API range `>=1.0.0 <2.0.0`
baked), served via `kainbain-frontend-1` on `https://kainbain.home/` and
`http://localhost:3100/`; backend container healthy on its existing image.

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 89`
  (0 behind; no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free).

## Note for the reviewer

Long-lived tabs running the stage70 bundle will pick up stage71 via the
stage64 stale-bundle watchdog (one reload to `index-aHI7nBCn.js`); the
phone task inspector is the place to check — ⚙ SETTINGS now sits in its
header next to the expand/close icons.
