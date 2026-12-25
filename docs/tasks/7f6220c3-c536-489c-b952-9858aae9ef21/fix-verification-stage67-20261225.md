# Stage 67 verification — "Cant see settings in the Ui": branch sync + restored stage66 fix + fresh live probe

## Root cause found this stage (branch/live divergence)

The stage66 fix (commit 77a7d404: pinned header controls wrap below sm so
the "Docs Repo" / "MENU" labels are not clipped at phone widths) was
deployed live to kainbain.home, but the runner then reset this worktree
to `origin/kb/7f6220c3…` (c06e3987) and parked the stage66 commits on a
`kb-recovery/…` branch. The task branch therefore no longer contained
the fix that live is serving — the next deploy from this branch would
have silently regressed the settings visibility, and anyone previewing
the branch saw the pre-stage66 UI.

## Fix this stage

- Cherry-picked 77a7d404 onto the task branch (new commit e305071d;
  `git diff HEAD 77a7d404` is empty — branch code is now identical to
  the deployed live frontend `ewrdad/kainbain-frontend:1.0.0-stage66-77a7d404`,
  bundle `assets/index-Cw2j9PYZ.js`, which contains "Separate Docs
  Repository"). No redeploy needed: live already serves this code.

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` (fresh, this stage);
  `git rev-list --left-right --count origin/main...HEAD` → `0  85`
  (0 behind, 85 ahead — fully up to date with origin/main; no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free).

## Tests (this stage)

Focused suites re-run: Header, MonitorPopoutButton, TabNavigator,
ProjectSettings, PathsAndReposSection, ProjectSettings.deepLink —
**6 files, 168 tests passed**.

## Fresh live probe (this stage, real browser clicks, not carried over)

Headless Chromium (agent-browser, fresh profile) against the live site
(http://192.168.1.206:3100/, same frontend container as kainbain.home):

- Default viewport: header shows labelled `SETTINGS` tab and
  `Docs Repo Off` pill. Real click on the Settings tab lands on
  `#/settings` (Project Settings), whose first viewport shows
  PROJECT DETAILS → SEPARATE DOCS REPOSITORY with the URL textbox
  ("SEPARATE DOCS REPOSITORY URL (OPTIONAL)") present and enabled.
  Screenshot inspected: `stage67-live-settings-1280.png`.
- 320px viewport: `SETTINGS` tab fully visible on its own wrapped row;
  clicking it shows the settings sub-tabs and the SEPARATE DOCS
  REPOSITORY block in the first viewport. Screenshots inspected:
  `stage67-live-320-home.png`, `stage67-live-320-settings.png`.

## Note for the reviewer

If your tab still shows the old UI, it is a long-lived tab on a
pre-stage64 bundle (which cannot self-reload): reload it once. Tabs on
the current bundle auto-reload once on focus when a newer bundle is
deployed.
