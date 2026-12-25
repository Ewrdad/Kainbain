# Stage 64 verification — "Cant see settings in the Ui": stale-tab root cause fixed

## Why stages 50–63 kept failing the same feedback

Every prior stage proved, with fresh browser profiles, that the labelled
SETTINGS tab and the Separate Docs Repository fields are visible at
320–1440px on the deployed build — and the reviewer kept reporting they
cannot see settings. The missing case was the reviewer's own browser:

- `kainbain.home` resolves to this host (192.168.1.206); `:3100` there is
  the deployment each stage redeployed. Fresh-profile probes there show
  SETTINGS clearly (stage64 screenshots below).
- But an SPA tab/PWA left open across a redeploy never re-reads the app
  shell, so the `Cache-Control: no-store` shell fix (stage48) cannot
  surface new UI to it. It keeps running the old bundle indefinitely —
  exactly the reported symptom, every stage, regardless of redeploys.
- The push service worker was also ruled out: `frontend/public/sw.js`
  has no `fetch` handler and caches nothing.

## Fix (commit 9cf206de)

`frontend/src/components/layout/VersionMismatchBanner.jsx` (already
mounted in the header on every view) gains a stale-bundle watchdog:

- `extractServedBundleName(html)` — hashed entry asset the served shell
  names (`/assets/index-<hash>.js`), null when absent (dev/error).
- `staleBundleReloadTarget({currentName, servedName, alreadyReloadedFor})`
  — reload target only when both names are proven, differ, and this
  session has not already reloaded for that target.
- `checkForStaleBundle()` — fetches `/` with `cache: 'no-store'`,
  compares against the running page's bundle, and reloads at most once
  per target (sessionStorage guard + in-memory mirror). Runs on mount,
  on window focus / visibility return, and every 60s. Any fetch failure
  is a silent no-op; dev mode (no hashed asset) never reloads.

## Tests

- New unit cases first (failed on old code: helpers undefined), then
  green: extraction matrix + reload-decision matrix incl. same-bundle,
  already-reloaded, and unproven-input cases.
- Focused suites: VersionMismatchBanner (7), Header, ProjectMenu,
  ProjectSettings (78), PathsAndReposSection, OnboardingEmptyState —
  **6 files, 184 tests passed**. ESLint on changed files: 0 errors
  (4 pre-existing warnings on untouched line 32).

## Live deployment + causal stale-tab probe

- Built `ewrdad/kainbain-frontend:1.0.0-stage64-9cf206de` from HEAD and
  redeployed `kainbain-frontend-1` via the live compose project
  (`/home/server/apps/kainbain`); `:3100` now serves
  `/assets/index-CdOmQY9f.js` (was `index-kWbIEHYS.js`).
- Stale-tab simulation (headless Chromium, real watchdog path): armed a
  route intercept so the watchdog's shell fetch returned a shell naming
  `index-FAKE97x.js`, then fired window focus. Result:
  `{"faked":1,"navAfterLoad":2,"navAfterFake":3,"navSettled":3,"guard":"index-FAKE97x.js"}`
  — exactly one reload, then settled (no loop), SETTINGS tab visible
  after. Screenshot: `stage64-stale-tab-after-reload.png`.
- Settings click-through at 1440 and 390 (fresh profiles):
  `{"width":"1440","tabVisible":true,"box":{"x":699,"w":105},"docsVisible":true}`
  and `{"width":"390","tabVisible":true,"box":{"x":255,"w":91},"docsVisible":true}`
  — clicking SETTINGS lands on Project Settings with the
  SEPARATE DOCS REPOSITORY block + URL/local-path fields in the first
  viewport. Screenshots: `stage64-live-settings-1440.png`,
  `stage64-live-settings-390.png`.

## Branch sync (stage goal)

- `git fetch origin`; `git rev-list --left-right --count
  origin/main...HEAD` → `0  82` (0 behind, up to date with origin/main).
- `git merge-tree --write-tree origin/main HEAD` → exit 0
  (conflict-free).

## Note for the reviewer

Open https://kainbain.home/ (or http://192.168.1.206:3100/) in the tab
that previously showed no settings and just switch to it / focus it:
the watchdog detects the stale bundle, reloads once, and the labelled
SETTINGS tab + Separate Docs Repository fields appear. A hard refresh
also works. If this still is not seen, the remaining suspect is a
different origin serving `main` — this branch's build is the one named
above (`index-CdOmQY9f.js`).
