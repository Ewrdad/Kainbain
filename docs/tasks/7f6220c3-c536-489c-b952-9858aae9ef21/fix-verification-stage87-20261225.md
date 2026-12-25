# Branch sync + "Cant see settings in the Ui" verification — stage87, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage) — no new commits on `origin/main`.
- `git rev-list --left-right --count HEAD...origin/main` → `106 0`
  (106 ahead with this task's commits, **0 behind** `origin/main@8e9e2c20`;
  merge-base == `origin/main` tip, so HEAD already contains main).
- Trial `git merge --no-commit --no-ff origin/main` → "Already up to
  date." (exit 0, aborted cleanly) — no merge conflicts possible.
- No code change was needed: the settings/docs-repo UI fixes from earlier
  stages are already on this branch and already deployed live
  (`kainbain-frontend-1`, image `1.0.0-stage85`, serving
  `assets/index-HtZaeIQk.js` at both `https://kainbain.home/` and
  `http://localhost:3100/`; bundle grep-verified to contain
  `Separate Docs Repository` and `docsRepo`).

## Where Settings is (direct answer to the human correction)

Top-right of the header on every screen: a **SETTINGS tab** next to
ORCHESTRATOR / FILES & REPO, plus a pinned **⚙️ SETTINGS** button
(`aria-label="Open Settings"`) beside the "Docs Repo Off" pill and MENU.
Clicking either lands on `#/settings`; its landing tab (PROJECT SETTINGS)
starts with the **SEPARATE DOCS REPOSITORY** card — URL + local-path fields
included. The same fields also appear by default (no "Advanced" disclosure
to expand) in both project dialogs, reached from the project dropdown
(`+ NEW PROJECT` / `+ ADD EXISTING PROJECT…`). If a long-lived tab still
shows the old UI, hard-reload it — `index.html` is served
`Cache-Control: no-store`, so a reload picks up the stage85 bundle.

## Fresh live probe this stage (`scratch/probe87-fresh.mjs`, fresh browser contexts)

First-visit contexts (no stored state) against `https://kainbain.home`,
real Playwright locator clicks on the pinned Open Settings button:

- **320 / 390 / 1440px**: click lands on `#/settings`; heading "Separate
  Docs Repository" in the first viewport at all three widths; URL input
  in-viewport at 390/1440 (at 320px the card heading is visible at load
  and the input is one small scroll below it).
- **Create New Project + Add Existing Project dialogs at 390/1440px**:
  Separate Docs Repository URL + local-path fields present and
  in-viewport by default, no expand/click needed.
- **7/7 checks pass, zero page errors.** Results:
  `stage87-proof/probe87-results.txt`; screenshots eyeballed this stage:
  `stage87-proof/v2-settings-{320,390,1440}.png`,
  `stage87-proof/v2-dialog-{NEWPROJECT,ADDEXISTINGPROJECT}-{390,1440}.png`.

Note on probe method: an earlier draft of this stage's probe reported false
failures (stored click coordinates raced a header reflow at 1440px, and
`innerText` returns the uppercase-transformed heading). Both were probe
bugs, fixed by using locator clicks and case-insensitive normalized text;
the screenshots from that first run already showed the card present.

## Tests

Focused vitest (Header, ProjectMenu, ProjectSettings,
PathsAndReposSection, ProjectBasicsSection): **181 passed**, 0 failed.

## Verdict

Branch is current with `origin/main` with no conflicts, and Settings
(including the separate-docs-repo fields, on the settings landing tab and
by default in the create/import dialogs) is visible and clickable in the
live UI at phone and desktop widths. No code change needed this stage;
docs/proof only.
