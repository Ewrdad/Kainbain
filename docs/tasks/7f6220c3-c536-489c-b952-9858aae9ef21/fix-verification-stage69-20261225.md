# Stage 69 verification — "Cant see settings in the Ui"

## Root cause this stage (branch/live divergence, again)

The stage68 fix (commit `5a1591c0`: labelled `⚙️ Settings` button in the
pinned header controls, so Settings stays visible even when the phone tab
row folds away) was deployed live as
`ewrdad/kainbain-frontend:1.0.0-stage68-5a1591c0` (bundle
`assets/index-Du_enRdu.js`, serving on :3100) but only existed on the
`kb-recovery/…2026-12-25T11-25-56` branch — the runner reset this worktree
to stage67 (`cd299556`). The task branch therefore did not contain the fix
live serves, so the next deploy from it would have regressed Settings
visibility (same divergence stage67 repaired for stage66).

## Fix this stage

- Cherry-picked `5a1591c0` onto the task branch (new commit `fe9d40a9`).
  `git diff HEAD 5a1591c0 -- frontend/` is empty: branch code is now
  byte-identical to what live serves. No redeploy needed.

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin main` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 87`
  (0 behind, fully up to date; no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free).

## Tests (this stage)

- `Header.test.jsx`: **63 tests passed** (including the stage68
  pinned-cluster Settings regression test).

## Fresh live probe (this stage, real browser clicks, screenshots inspected)

Headless Chromium (agent-browser, fresh profile) against the live site
(`http://192.168.1.206:3100/`, bundle `index-Du_enRdu.js`):

- Desktop: pinned `⚙️ SETTINGS` button present top-right (and the
  `SETTINGS` tab). Real click on the pinned button → `#/settings`, first
  viewport shows PROJECT DETAILS → SEPARATE DOCS REPOSITORY with the
  "SEPARATE DOCS REPOSITORY URL (OPTIONAL)" textbox.
  Screenshot inspected: `stage69-proof/stage69-live-settings-click.png`.
- 320px folded state (the reported condition): viewport 320×700 and the
  real `kainbain:mobile-toolbar-collapse` event dispatched — measured tab
  row `maxHeight: 0px, opacity: 0` (tab-strip Settings gone) while the
  pinned button stayed fully in viewport (`x=20, right=123, width=103`).
  Real click from that state lands on `#/settings` with the docs-repo
  block present. Screenshot inspected: `stage69-proof/stage69-live-320-folded.png`
  (⚙ SETTINGS fully visible top row, tab row folded away).

## Note for the reviewer

Tabs already open on older bundles auto-reload once on focus (stage64
watchdog); a tab parked on a pre-stage64 bundle still needs one manual
reload. The word "Settings" is now in the pinned top-right controls on
every view, folded or not — no scrolling needed to find it.
