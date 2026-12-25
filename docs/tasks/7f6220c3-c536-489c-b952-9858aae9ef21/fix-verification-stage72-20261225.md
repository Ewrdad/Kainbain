# Stage 72 verification — "Cant see settings in the Ui"

## Root cause found this stage (why stages 56–71 kept recurring)

The branch kept losing already-deployed Settings fixes. Each stage's
agent committed its fix, deployed it live, and the branch was then
reset to a recovery snapshot (`kb-recovery/7f6220c3-...`), dropping the
last commit(s). Two fixes were missing from this branch at stage start:

- `1f1b38c9` (stage70) — labelled Settings buttons in the observability
  monitor headers (`ObservabilityDashboard.jsx`,
  `MobileMonitorView.jsx`): the global header is hidden on that view, so
  there was no route to Project Settings / the docs-repo fields.
- `6e13891f` (stage71) — labelled Settings button in the phone task
  inspector (`TaskDetailOverlayContent.jsx`): the inspector is
  `fixed inset-0` below `md`, covering the global header entirely.

Worse, the two lost commits were siblings, not ancestors: stage71's
parent was the stage70 docs commit, not `1f1b38c9`. So the stage71 live
build (`index-aHI7nBCn.js`) contained the inspector button but **not**
the observability buttons. A fresh probe of that live bundle this stage
proved it: observability had no Settings button at desktop or phone
(`stage72-proof/stage72-observability-missing.png` — Back + Configure
only). Merging this branch as-is would have shipped a live regression.

## Fix this stage

- Cherry-picked both lost commits onto this branch (stage70 docs-file
  both-add conflict resolved by combining both versions; code applied
  cleanly). Branch now contains board header button (stage68), phone
  inspector button (stage71), and observability buttons (stage70).
- Rebuilt the frontend from this branch and redeployed it live, so
  branch and live finally match: image
  `ewrdad/kainbain-frontend:1.0.0-stage72` (bundle
  `index-CTLSTkpQ.js`, API range `>=1.0.0 <2.0.0` baked), served via
  `kainbain-frontend-1` on `https://kainbain.home/` and
  `http://localhost:3100/`; backend healthy on its existing image.
- Audited the remaining full-screen surfaces: `system-settings` already
  carries a banner routing to Project Settings → Files & Repos;
  `TaskReviewPage`'s `fixed inset-0` elements are transient confirm
  modals; survey/accessibility/task-detail views keep the global
  header. No other surface covers the header without a Settings route.

## Fresh live proof (stage72, headless Chromium, real clicks + hit-testing)

10/10 checks passed (`stage72-proof/` screenshots inspected):

- Desktop 1440 board: `header-settings-button` 106×44px, hit-test lands
  on it; click → `#/settings` with SEPARATE DOCS REPOSITORY fields.
- Phone 390: tap task card → inspector `⚙️ SETTINGS` 103×44px in its
  header, hittable (`stage72-phone-inspector.png`); click →
  `#/settings/files-repos` with the docs-repo URL field.
- Observability desktop + phone 390: `⚙ Settings` buttons present,
  visible, hittable (`stage72-observability.png`,
  `stage72-phone-observability.png`); click → `#/settings/files-repos`.

Professional-note: on a still-open pre-stage72 tab, one manual reload
(or the stage64 stale-bundle watchdog) picks up `index-CTLSTkpQ.js`.

## Tests

- Focused vitest (Header, TaskDetailOverlay, ObservabilityDashboard,
  MobileMonitorView, ProjectSettings, VersionMismatchBanner):
  **290 tests passed** (6 files).

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 91`
  (before this stage's docs commit; 0 behind, no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free).
