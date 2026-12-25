# Stage 70 verification — "Cant see settings in the Ui"

## What was checked this stage

Contract surface re-verified end to end on the live deployment with
**real mouse clicks** (headless Chromium over CDP `Input.dispatchMouseEvent`
plus `elementFromPoint` hit-testing — not DOM `fireEvent`, which bypasses
hit-testing and cannot prove a tap lands):

- Served bundle on both `http://localhost:3100/` and
  `https://kainbain.home/` is `assets/index-BrVneUfC.js` and contains
  `header-settings-button` / `Open Settings`. Shell headers are
  `Cache-Control: no-store`; hashed assets are immutable (correct for
  content-hashed names). The push service worker (`/sw.js`) has no fetch
  handler, so it cannot pin a stale shell.
- Desktop 1440px: `SETTINGS` tab **and** pinned `⚙️ SETTINGS` button both
  visible top-right; real click navigates to `#/settings`.
- Phone 390px and 320px: pinned `⚙️ SETTINGS` fully visible with its label
  (measured 103×44px, hit-test lands on the button's own span). Real click
  → `#/settings`; Settings page shows PROJECT DETAILS → SEPARATE DOCS
  REPOSITORY with URL + local-path fields. After real board scrolling the
  pinned button stays put and clickable.
- Landscape phone 844×390: pinned Settings in viewport (top 0–44px).
- Create dialog (`+ New Project`, desktop and phone): "SEPARATE DOCS
  REPOSITORY (OPTIONAL)" fields render directly after Project Name, in the
  first viewport, no expander. Adopt dialog (`+ Add Existing Project…`):
  same, directly after Project Directory. Screenshots inspected:
  `stage70-proof/stage70-create-dialog-phone.png` (phone create dialog,
  docs fields fully visible above Git Remote URL).

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 88`
  (0 behind, fully up to date; no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free).

## Tests (this stage)

- Focused vitest (Header, TabNavigator, ProjectMenu,
  VersionMismatchBanner, ProjectSettings, SystemSettingsContent):
  **200 tests passed** (6 files).

## No code change this stage

The stage68 pinned-Settings fix is already on this branch and is what live
serves (verified above, byte-for-byte the served bundle contains it).
Re-applying it would be a no-op; this stage adds the fresh real-click proof
(including the previously unprobed create/adopt dialogs and landscape)
under `stage70-proof/`.

## Note for the reviewer

If a still-open tab shows no Settings, it is running a pre-stage64 bundle
(no self-reload watchdog) — one manual reload picks up the current bundle,
whose pinned header controls carry the labelled **Settings** button on
every view and width. Fresh loads were verified at 320/390/844/1440px.
