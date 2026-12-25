# Stage 77 verification — "Cant see settings in the Ui" + branch sync

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 96`
  (0 behind main — no merge needed; 96 ahead with this task's commits).
- `git merge-tree --write-tree origin/main HEAD` → exit 0, no
  conflicted files (conflict-free).
- Working tree clean before this stage's docs commit.

## Settings visibility — fresh live probe this stage

Fresh headless-Chromium probe against the live deployment
(`https://kainbain.home/`, served bundle `index-CTYNxWHx.js`,
image `ewrdad/kainbain-frontend:1.0.0-stage78`) at 1440px, 390px
and 320px widths, checking every width for a Settings control that
is both visible (in-viewport, non-zero box) and hittable
(`elementFromPoint` at its centre):

- All three widths: TWO labelled Settings controls hittable — the
  `SETTINGS` tab and the pinned `header-settings-button`
  ("Open Settings") in the always-visible header cluster.
- Clicking the pinned button (real click) at all three widths
  navigates to `#/settings`, where the default Project tab shows
  "SEPARATE DOCS REPOSITORY" with its URL field ("Separate Docs
  Repository URL (optional)") — no tab-hunting needed.
- Screenshots inspected visually: `stage77-fresh-proof/`
  (`probe77-1440-home.png`, `probe77-390-home.png`,
  `probe77-390-settings.png`).

## Tests

- Focused vitest on this branch (Header, TabNavigator,
  ProjectSettings, SystemSettingsContent, OnboardingEmptyState):
  **184 tests passed** (5 files).

## Note for the human reviewer

Open `https://kainbain.home/` fresh (hard-reload once if a tab was
left open from an older bundle): the pinned `SETTINGS` button is in
the header at every width, and Project Settings shows the Separate
Docs Repository fields on the default Project tab.
