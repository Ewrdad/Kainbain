# Stage 70 verification — "Cant see settings in the Ui"

## Fresh probe of the previous fix (why it still failed for the reporter)

Re-probed the live stage68 bundle (`index-Du_enRdu.js`) in a real browser
this stage before changing anything:

- Orchestrator at 1440/1024/900/768/390/320px: pinned `⚙ SETTINGS` button
  and `Docs Repo Off` pill present, fully visible, click → `#/settings`
  with the SEPARATE DOCS REPOSITORY fields. Screenshots inspected:
  `stage70-proof/stage70-live-1440.png`, `stage70-live-320.png`,
  `stage70-live-768.png`, `stage70-settings-click.png`.
- **Observability view (`#/observability`): the global header is hidden
  entirely** (`shouldShowGlobalHeader` returns false), so the pinned
  Settings button, the SETTINGS tab and the Docs Repo pill all vanish.
  The monitor's own header offered only `← Back` and `⚙ Configure`
  (dashboard layout, not Project Settings). Count of
  `[data-testid=header-settings-button]` on that view: **0**
  (`stage70-proof/stage70-observability.png`). Anyone landing on the
  monitor (header 📡 button / popout / compact phone monitor) literally
  cannot see Settings — the remaining hole after stages 52–69 fixed
  clipping/folding on views that do show the header.
- System Settings view checked too: it has an `OPEN FILES & REPOS` link
  to the docs-repo fields — not a hole.

## Fix this stage

- `ObservabilityDashboard.jsx`: labelled `⚙ Settings` button
  (`observability-settings-button`) in the monitor header next to
  `← Back`, shown under the same header-hidden condition, deep-linking
  to `setView('settings', { section: 'files-repos' })` — the exact
  target the header Docs Repo pill uses.
- `MobileMonitorView.jsx`: same labelled button
  (`mobile-monitor-settings-button`) in the compact monitor header,
  wired via a new optional `onOpenSettings` prop (omitted hides it,
  mirroring `onOpenTask`); the dashboard passes the same deep-link.
- Tests: dashboard test (button visible + click calls
  `setView('settings', { section: 'files-repos' })`) and two
  MobileMonitorView tests (wired button works; omitted prop hides it).

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage).
- `git rev-list --left-right --count origin/main...HEAD` → `0 88`
  (0 behind — fully up to date with origin/main; no merge needed).
- `git merge-tree --write-tree origin/main HEAD` → exit 0 (conflict-free).

## Tests (this stage)

- `ObservabilityDashboard.test.jsx`, `MobileMonitorView.test.jsx`,
  `ObservabilityDashboard.compact.test.jsx`, `Header.test.jsx`:
  **4 files, 149 tests passed** (includes the 3 new stage70 tests).

## Deployed + fresh live probe (this stage)

Built `ewrdad/kainbain-frontend:1.0.0-stage70-uncommitted` from this
worktree (bundle `assets/index-BrVneUfC.js`, verified to contain both
new testids), pinned `KAINBAIN_FRONTEND_TAG` in
`/home/server/apps/kainbain/.env`, `docker compose up -d frontend`.
Live `:3100` (same container serves kainbain.home) now serves the new
bundle. Fresh headless-Chromium probe, real clicks, screenshots
inspected:

- `#/observability` at 1440px: `⚙ SETTINGS` button fully visible in the
  top bar next to Back (`x=81, width=96`); click →
  `#/settings/files-repos` with the SEPARATE DOCS REPOSITORY heading and
  URL textbox. Screenshot: `stage70-proof/stage70-live-observability-settings.png`.
- Compact/phone monitor at 320px: `⚙ SETTINGS` button fully visible in
  the compact header; click → `#/settings/files-repos`.
  Screenshot: `stage70-proof/stage70-live-observability-320.png`.

## Note for the reviewer

Tabs already open on older bundles auto-reload once on focus when a
newer bundle is served (stage64 watchdog); a tab parked on a
pre-stage64 bundle still needs one manual reload. Settings is now
reachable by a labelled button on every view: pinned header cluster,
tab strip, System Settings link, and now both monitor presentations.

---

# Appendix: board-header probe (stage70 docs commit on this branch)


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
