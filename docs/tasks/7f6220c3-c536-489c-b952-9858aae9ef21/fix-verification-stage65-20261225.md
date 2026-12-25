# Stage 65 verification — "Cant see settings in the Ui": branch sync + fresh live proof

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin`; `git rev-list --left-right --count origin/main...HEAD`
  → `0  83` (0 behind, 83 ahead — fully up to date with origin/main).
- `git merge-tree --write-tree origin/main HEAD` → exit 0
  (conflict-free).
- Branch `kb/7f6220c3-c536-489c-b952-9858aae9ef21` already tracks
  `origin/kb/7f6220c3-c536-489c-b952-9858aae9ef21` at the same commit;
  no merge was needed. No code changes this stage.

## Fresh live probe (this stage, not carried over)

Live deployment serves `/assets/index-CdOmQY9f.js` (stage64 frontend,
`ewrdad/kainbain-frontend:1.0.0-stage64-9cf206de`) on both
`http://192.168.1.206:3100/` and `https://kainbain.home/`.

Headless Chromium (CDP, fresh profile) at 1440 / 390 / 320px:
the labelled `⚙️Settings` tab is in the primary navigation and
fully inside the viewport at every width (1440: x=699 w=105;
390: x=255 w=91 right=346; 320: x=8 w=91). Clicking it navigates to
`#/settings`, whose first viewport shows PROJECT DETAILS →
SEPARATE DOCS REPOSITORY with the URL and local-path fields.

Screenshots (inspected visually this stage):
`stage65-live-settings-1440.png`, `stage65-live-settings-390.png`.

## Tests

Focused suites re-run this stage: VersionMismatchBanner, Header,
ProjectMenu, TabNavigator, ProjectSettings, PathsAndReposSection —
**6 files, 179 tests passed**.

## Note for the reviewer

The live build is `index-CdOmQY9f.js`. A tab still running an older
bundle (from before the stage64 stale-bundle watchdog existed) cannot
self-reload — reload that tab once (hard refresh / reopen the link);
the labelled SETTINGS tab and Separate Docs Repository fields then
appear. Tabs on the current bundle auto-reload once on focus when a
newer bundle is deployed.
