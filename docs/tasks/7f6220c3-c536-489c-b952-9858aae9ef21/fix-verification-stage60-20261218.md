# Stage 60 verification — branch up to date with main, settings visible in UI (kainbain.home)

## Stage goal
Make sure this task branch is up to date with main and is without merge conflicts.
Human correction carried into this stage: "Cant see settings in the Ui".

## Fresh evidence (this stage, not carried over)

### Branch sync (stage goal)
- `git fetch origin main`; `git rev-list --left-right --count origin/main...HEAD`
  → `0  78` (0 behind, 78 ahead of `origin/main` tip `8e9e2c20`). No merge
  needed; no merge commit added.
- `git merge-tree --write-tree origin/main HEAD` → exit 0, tree
  `5b9a833ec22d653239d62dec26d6ae73292e5930`, no conflict output:
  branch merges conflict-free.

### Why the human still could not see settings — deployment identity
Previous stages probed only `http://localhost:3100/`. This stage probed
the human-facing deployment `https://kainbain.home/` directly:
- It serves the same branch bundle `assets/index-CrcRS_f5.js`
  (3× "Separate Docs Repository"), i.e. code-identical to HEAD
  (`git diff 87930d8d..HEAD -- frontend api runner` is empty; the
  deployed image is `ewrdad/kainbain-frontend:1.0.0-stage55-87930d8d`).
- `index.html` is served `Cache-Control: no-store` on both :3100 and
  kainbain.home (verified with `curl -I`), so a fresh navigation always
  revalidates the shell and picks up the current hashed bundle. A tab
  left open since before this branch deployed keeps running the old
  in-memory bundle until reloaded — if settings still can't be seen,
  hard-refresh the tab.

### Real-click live probe on https://kainbain.home (headless Chromium,
`/tmp/probe60b.cjs` + `/tmp/probe60c.cjs`, real clicks only)
- SETTINGS tab (`button[aria-label="Settings"]`, text "⚙️ SETTINGS")
  found, in-viewport. Real click → `#project-docs-repo-url-input`
  rendered at `#/settings`.
- System Settings (`#/system-settings`) shows the prominent
  "Separate Docs Repository is per-project…" banner; real click on its
  "Open Files & Repos" link → `#/settings/files-repos` with the
  docs-repo field rendered.
- Project pill dropdown → "+ New Project" real click → Create dialog
  with visible inputs `docs-repo-url-input` /
  `docs-repo-local-path-input` under "SEPARATE DOCS REPOSITORY
  (OPTIONAL)" (screenshot inspected).
- Project pill dropdown → "+ Add Existing Project…" real click →
  Adopt dialog with the same docs-repo inputs visible (screenshot
  inspected).
- Phone widths on :3100 (`/tmp/probe60.cjs`): SETTINGS tab fully
  in-viewport at 390px and 768px, fresh and after real wheel/container
  scrolling (tab row does not fold away in this build's live state);
  Settings landing tab shows the "SEPARATE DOCS REPOSITORY OFF" block
  with the URL field in the first screenful at 1440×900.
- Screenshots inspected visually: `stage60-home-{settings-tab,
  system-settings,banner-landing,project-dropdown,create-dialog,
  adopt-dialog}.png`, `stage60-w{390,768}-fresh.png`,
  `stage60-settings-landing-1440.png` in this folder.

### Tests
Focused frontend suites (Header, TabNavigator, ProjectMenu,
ProjectSettings, PathsAndReposSection, SystemSettingsContent):
6 files, 201 tests passed (`npx vitest run` from `frontend/`).

## Conclusion
Branch is 0-behind / conflict-free vs `origin/main`. Settings (header
tab, Menu entry, System Settings pointer, Create/Adopt dialogs,
Project Settings → Files & Repos fields) is verifiably visible and
clickable on the human-facing kainbain.home deployment — not just
:3100. No product-code change was needed this stage; the remaining
variable is a stale in-memory tab, fixed by reloading (the shell is
`no-store`). Note `origin/main` itself does not contain these settings
until this branch merges; they are live on kainbain.home via the
branch deployment.
