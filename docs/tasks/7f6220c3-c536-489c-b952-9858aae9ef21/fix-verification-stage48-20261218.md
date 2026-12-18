# Fix verification — "Cant see settings in the Ui" (stage 48, 2026-12-18)

## Stage goal

Make sure this task branch is up to date with main without merge conflicts,
and that the separate-docs-repo (stealth mode) settings are visible in the UI.

## Branch state (observed this stage)

- `git fetch origin` → ok. `git rev-list --left-right --count
  origin/main...HEAD` → **0 behind / 63 ahead**.
- `git ls-files -u | wc -l` → **0** unmerged paths.
- `git merge-tree --write-tree origin/main HEAD` → exit **0** (no conflicts).
- No merge needed: the branch is current and conflict-free.

## Root cause of the repeated complaint (observed this stage)

The settings were implemented and always-visible in this branch's code, but
the live UI at `:3100` was still serving the old
`ewrdad/kainbain-frontend:1.0.0-724032d6` image. I fetched that bundle
(`assets/index-oS2aK0xY.js`) and confirmed it still contains the collapsed
**"Advanced options: separate docs repo"** disclosure and the terse
"Docs Off" pill — the build from before the stage-45/47 visibility fixes.
A reviewer opening the live UI therefore literally could not see the
settings without expanding a disclosure labelled "Advanced".

Previous stages deferred this to the merge stage ("ships after merge +
redeploy"), so the complaint repeated. This stage deployed the branch build.

## What I did this stage

- Built the frontend image from this branch (HEAD `8767c36e`):
  `docker build -f frontend/Dockerfile -t ewrdad/kainbain-frontend:1.0.0-8767c36e --build-arg VITE_BUILD_REF=1.0.0-8767c36e .`
  → success.
- Recreated only the `kainbain-frontend-1` container on `:3100` from that
  image (same network/alias `frontend`, port `3100:80`, restart
  `unless-stopped`). The previous container was renamed to
  `kainbain-frontend-1-rollback-724032d6` (stopped) and the old image is
  retained, so rollback is one rename/run away. Backend untouched;
  `GET /status` → `ok`, commit `1.0.0-28aac94`.
- No source-code change was needed: the always-visible UI was already in
  the branch (stage 45–47). This stage is deployment + verification.

## Verification (all observed this stage)

- Focused suites (Header, ProjectSettings, PathsAndReposSection,
  ProjectBasicsSection, ProjectExplorer) → **5 files, 177 tests passed**.
- New live bundle (`assets/index-DveQ-uwP.js`): "Advanced options:
  separate docs repo" ×**0** (was ×2 in the old bundle), "Separate Docs
  Repository" ×13, "Docs Repo " pill ×3.
- Real browser (agent-browser/Chromium, `--no-sandbox`) against the live
  `:3100`:
  - Header pill renders **"📚 Docs Repo Off"** with aria-label
    "Separate Docs Repository: Off — open Files and Repos".
  - Project dropdown → "+ NEW PROJECT" opens the Create dialog showing a
    single **"SEPARATE DOCS REPOSITORY (OPTIONAL)"** block directly after
    Project Name (URL + local-path fields, first viewport, nothing to
    expand): `stage48-live-create-dialog.png`.
  - The Adopt dialog renders the same `DocsRepoFields` component
    ([Header.jsx](../../../../frontend/src/components/layout/Header.jsx));
    it is covered by the same tests and bundle strings.

## Where to find it (live now at :3100)

- Header: persistent "📚 Docs Repo On/Off" pill → Project Settings →
  Files & Repos.
- Project dropdown → "+ NEW PROJECT" or "+ ADD EXISTING PROJECT…": the
  "Separate Docs Repository (optional)" block is always visible, no
  disclosure to open.
- Project Settings → Project tab (default) and Files & Repos tab: editable
  block with status.
- FILES & REPO tab: "📚 Docs Repo On/Off" chip.
- Settings search: `separate`, `docs repo`, `stealth`.
- System Settings: green pointer banner to Project Settings → Files & Repos.
- First-run screen: "Stealth mode? …" hint.

## Reviewer note

Hard-refresh the live UI (`Cache-Control: no-store` on the app shell) and
the settings are visible as above. Note the frontend container was
recreated by hand for this verification; at the next regular deploy the
compose project will recreate it from the merged image as usual. If the
rollback container name shadows anything, remove
`kainbain-frontend-1-rollback-724032d6` once satisfied.
