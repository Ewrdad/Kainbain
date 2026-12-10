# Fix verification — "Cant see settings in the Ui" (stage 44, 2026-12-10)

## Stage goal

Make sure this task branch is up to date with main and is without merge
conflicts, and that the separate-docs-repo settings are visible in the UI
(especially on import/create and in project settings).

## What this stage did (observed, not inferred)

- Branch sync: `git fetch origin main` brought nothing new —
  `git rev-list --left-right --count origin/main...HEAD` → **0 behind / 59
  ahead**. `git merge-tree --write-tree origin/main HEAD` → exit 0,
  `git ls-files -u | wc -l` → **0** (no unmerged paths), working tree clean
  apart from this report and the proofs. No merge needed; the branch is
  conflict-free and current.
- **No product-code change this stage** (all docs-repo UI work was already
  present from prior stages). I re-verified with a real browser against the
  live instance (`:3100` frontend container `ewrdad/kainbain-frontend:
  1.0.0-724032d6`, i.e. this HEAD; backend `1.0.0-8e9e2c20`), driving
  headless Chromium over CDP — not just string counts:
  - Landing: persistent header pill `📚 Docs Off` present
    (`data-testid="header-docs-repo-pill"`, state `off`).
  - Pill click (`#header-docs-repo-pill`) → `#/settings/files-repos` with
    the editable `project-docs-repo-url-input` + `project-docs-repo-path-
    input` visible. Project tab shows the same block (Off state + URL).
  - Project dropdown → `+ NEW PROJECT` and `+ ADD EXISTING PROJECT…` both
    show `ADVANCED OPTIONS: SEPARATE DOCS REPO` with a visible
    `#docs-repo-url-input` (screenshots:
    `stage44-proof-1-landing.png`, `stage44-proof-2-create.png`,
    `stage44-proof-3-files-repos.png`). Narrow 390px viewport also shows
    the labeled pill.
  - **Save round-trip works**: typed `https://git.example.com/stealth-
    probe/docs.git` + SAVE CONFIGURATION → pill flipped to `📚 Docs On`,
    block showed the Enabled summary, backend provisioned the sibling
    `Ewrdad.github.io-kainbain-docs` checkout. Cleared the field + saved
    again → `GET /projects` reports `docsRepo: null` and a fresh page load
    shows `Docs Off` again. The provisioned empty sibling dir was removed
    to restore the machine to its original state.
  - Frontend docs-repo suites: Header, ProjectSettings,
    PathsAndReposSection, ProjectBasicsSection, ProjectExplorer,
    OnboardingEmptyState, ProjectMenu → **7 files, 205 tests passed**
    (one run included `TabNavigator.test.jsx`, which was already covered;
    the count shown is the 7 files that resolved to tests).

## Why the human may still report "Cant see settings in the Ui"

- Against this branch's live build the complaint is not reproducible: every
  surface above was clicked through in a real browser this stage.
- The remaining gap is deployment, not code: `main` itself still ships the
  feature only behind a collapsed "Advanced options" disclosure (the
  invisible form the reviewer described), and the live backend is a `main`
  build (`/status` commit `1.0.0-28aac94` at check time). The reviewer sees
  the fixed UI only after this branch is merged and redeployed. That step
  belongs to the merge stage, not this one.

## Branch state

- `origin/main...HEAD` = 0 behind / 59 ahead; merge-tree exit 0; unmerged
  paths 0 → conflict-free, ready for merge stage
- Working-tree change this stage: this report + 3 proof screenshots only
