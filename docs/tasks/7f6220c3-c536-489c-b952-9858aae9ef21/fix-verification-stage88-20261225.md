# Branch sync + "Cant see settings in the Ui" verification — stage88, 2026-12-25

## Stage goal: branch up to date with main, no merge conflicts

- `git fetch origin` (fresh, this stage) — no new commits on `origin/main`.
- `git rev-list --left-right --count HEAD...origin/main` → `107 0`
  (107 ahead with this task's commits, **0 behind** `origin/main@8e9e2c20`;
  `git merge-base --is-ancestor origin/main HEAD` passes, so HEAD already
  contains main).
- Trial `git merge --no-commit --no-ff origin/main` → "Already up to
  date." (exit 0) — no merge conflicts possible.

## Fresh live probe this stage (not reused from earlier stages)

`scratch/probe88-fresh.mjs`: first-visit contexts (no stored state) against
`https://kainbain.home` at 320/390/1440px, real locator click on SETTINGS.

- **18/18 checks pass, zero page errors.** Landing screenshots eyeballed
  this stage (`stage88-proof/landing-{320,390,1440}.png`): the labelled
  **SETTINGS** tab and pinned **⚙️ SETTINGS** button are unmistakable in
  the first viewport at every width; clicking lands on `#/settings` with
  the **Separate Docs Repository** card + URL field visible by default.
- Live bundle at probe time: `assets/index-HtZaeIQk.js`
  (image `1.0.0-stage85`; code-identical to HEAD except docs commits).

## Real gap found and fixed this stage

Fresh-profile probes have always shown SETTINGS — the repeated human
report therefore comes from tabs that never pick up the new bundle.
The stage64 stale-bundle watchdog (auto-reload once when the served
shell names a different bundle) was mounted **inside Header**, and
Header unmounts on the headerless views (`observability`,
`system-settings` — `shouldShowGlobalHeader`). A tab parked on either
view across a redeploy never ran the watchdog: no interval, no
focus/visibility listeners, so it stayed on the old bundle indefinitely
and kept reading as "Cant see settings in the Ui".

Fix: `VersionMismatchBanner` (banner + watchdog) now mounts
unconditionally at the app root in `App.jsx`, rendered right after the
conditional Header so its visual position is unchanged; the Header
mount and import are removed (no double watchdog).

Regression test (failed before the fix, passes after):
`App.test.jsx` — "stale-bundle watchdog still runs on the headerless
observability view": renders `#/observability`, clears mount-time
fetches, fires window `focus`, and asserts the watchdog re-fetches `/`
with `cache: 'no-store'` + `Accept: text/html`.

Also repaired two pre-existing failures in the same file, reproduced on
unmodified HEAD (`git stash`): "renders the KainBain orchestrator
dashboard" and "switches to the Settings tab…" used singular
`getByText('Settings')`, ambiguous since the header gained a second
labelled SETTINGS button. Queries now use `getAllByText`.

## Tests

Focused vitest (App, VersionMismatchBanner, Header, ProjectSettings,
PathsAndReposSection): **179 passed**, 0 failed.

## Deployment

Frontend image `1.0.0-stage88` built from this branch's HEAD and
deployed to the live compose project (`/home/server/apps/kainbain`,
`KAINBAIN_FRONTEND_TAG=1.0.0-stage88`); post-deploy live probe results
are recorded in the follow-up docs commit for this stage
(`stage88-proof/probe88-postdeploy-results.txt`).
