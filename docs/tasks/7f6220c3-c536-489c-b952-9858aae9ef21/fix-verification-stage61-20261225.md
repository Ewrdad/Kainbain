# Stage 61 verification — branch sync + "Cant see settings in the Ui"

## Stage goal: up to date with main, no merge conflicts

- `git fetch origin` then `git rev-list --left-right --count origin/main...HEAD`
  → `0  79` (0 behind, 79 ahead); `origin/main` (`8e9e2c20`) is an ancestor
  of HEAD (`26f43371`), so no merge was needed.
- `git merge-tree --write-tree origin/main HEAD` → exit 0, no conflict
  output: branch merges conflict-free.
- Working tree clean before this doc.

## Human correction: "Cant see settings in the Ui"

Root cause this stage: the human-facing deployment
(`https://kainbain.home/`, served by the `kainbain` compose project in
`/home/server/apps/kainbain`) was still running the stage55 frontend image
(`1.0.0-stage55-87930d8d`, bundle `index-CrcRS_f5.js`) while the branch tip
had moved on through stages 56–60. Fixed by rebuilding the frontend image
from HEAD and rolling only the frontend service:

- `docker build -f frontend/Dockerfile --build-arg VITE_BUILD_REF=stage61-26f43371
  -t ewrdad/kainbain-frontend:1.0.0-stage61-26f43371 .` → built OK.
- Set `KAINBAIN_FRONTEND_TAG=1.0.0-stage61-26f43371` in
  `/home/server/apps/kainbain/.env`, `docker compose up -d frontend`.
- Live now serves `assets/index-0K5EtH9g.js`; bundle contains 13×
  "Separate Docs Repository" / 22× "Docs Repo" (checked in-container).

Note: `origin/main` itself does not contain these settings until this
branch merges; they are live on kainbain.home via this branch deployment.
A tab left open on the old bundle keeps running it until reload (the shell
is served `no-store`, so a fresh navigation picks up the new bundle).

## Real-click live probe on https://kainbain.home (headless Chromium)

Probes `/tmp/probe61.cjs` + `/tmp/probe61b.cjs`, real clicks/measurements:

- SETTINGS tab (`button[aria-label="Settings"]`, text "⚙️ SETTINGS") found
  fully in-viewport at 1440 / 900 / 390 / 320px, fresh and after scrolling.
- Real click on SETTINGS → `#/settings` landing tab renders
  `#project-docs-repo-url-input` ("SEPARATE DOCS REPOSITORY OFF" block with
  URL + local-path fields in the first screenful) — screenshot
  `stage61-live-settings.png` inspected.
- Project pill → "+ New Project" real click → Create dialog shows
  "SEPARATE DOCS REPOSITORY (OPTIONAL)" with `docs-repo-url-input` /
  local-path inputs directly under Project Name — screenshot
  `stage61-live-create.png` inspected.
- 390px: SETTINGS tab box `{x:255, y:56, w:91, h:44}` fully on-screen —
  screenshot `stage61-live-390.png` inspected (also shows the pinned
  "Docs Repo Off" pill).

## Tests

Focused frontend suites (Header, TabNavigator, ProjectMenu,
OnboardingEmptyState, ProjectSettings, ProjectBasicsSection,
PathsAndReposSection, SystemSettingsContent): 8 files, 220 tests passed
(`npx vitest run` from `frontend/`).

## Conclusion

Branch is 0-behind / conflict-free vs `origin/main`
(`git merge-tree` exit 0). The human-facing deployment now serves a fresh
frontend build of this exact branch tip, and a real-click probe proves the
labelled SETTINGS tab, the Settings landing docs-repo fields, and the
Create-dialog docs-repo fields are visible and clickable at desktop and
phone widths. No product-code change was needed this stage.
