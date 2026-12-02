# Addendum — Dependency Audit Gate recovery (2026-12-02)

The UX implementation for this task was already complete and committed
(`TaskReviewPage.jsx` copy polish + `TaskReviewPage.test.jsx` docs-only case,
matching `SPEC.md`). The CI re-run failed only on the **Dependency Audit
Gate**: 10 non-allowlisted high/critical `npm audit` findings published
upstream after this branch was cut (cross-spawn #1250823, minimatch
#1251016/#1251034/#1251035, ws #1251030, react-router #1250826/#1250828).
The failure was pre-existing on `main` (this branch touched no package
files), but the stage requires all checks green, so it was fixed here by
patching, not allowlisting.

## Changes (this session, uncommitted at write time)

- `api/package.json` overrides: `minimatch` ^11.0.1 → ^11.0.8 (both scopes);
  added `cross-spawn: ^7.1.0`, `ws: ^8.23.0` (repo's established overrides
  convention for transitive CVEs).
- `frontend/package.json`: `react-router` ^7.18.4 → ^7.18.5; overrides
  `minimatch` → ^11.0.8 (both scopes); added `cross-spawn: ^7.1.0`,
  `ws: ^8.23.0`.
- `api/package-lock.json`, `frontend/package-lock.json`: regenerated —
  cross-spawn 7.0.6 → 7.1.2, minimatch 11.0.4 → 11.0.10 (+ its
  `@isaacs/nonrecursive-glob-match` 1.0.3 → 1.1.0), ws 8.22.0 → 8.23.1,
  react-router 7.18.4 → 7.18.7, plus `@fastify/websocket` 11.3.3 → 11.3.8
  (see below). One stale nested `eslint/node_modules/minimatch@11.0.4`
  lockfile entry was dropped so the tree re-dedupes to 11.0.10.
- `scripts/dep-audit-allowlist.json`: removed stale `#1243084` (happy-dom —
  gate reported it matches no current finding); `DEPRECATIONS.md` dated
  exceptions updated to match.

## ws 8.23 incompatibility found and fixed

Bumping ws to 8.23.1 broke `api/routes/ws.test.js` (4/4 failed with
"Unexpected server response: 400" on `injectWS`). Causation was verified by
temporarily pinning ws back to 8.22.0 (tests pass) and restoring 8.23.1
(tests fail). Root cause: `@fastify/websocket@11.3.3` is incompatible with
ws 8.23; upstream shipped the fix in `@fastify/websocket@11.3.8`
(2026-12-01), already allowed by the `^11.3.0` range. After
`npm update @fastify/websocket`, all 4 tests pass on ws 8.23.1.

## Verification (this session)

- `node scripts/check-dep-audit.mjs` → exit 0, no findings.
- Frontend suite: 367 files / 5086 tests pass.
- API suite: 488 files / 7911 passed, 3 skipped, exit 0.
- Frontend production build: exit 0. API + frontend lint: 0 errors.
- `npm run depcheck`: api/frontend/root all PASS.
- Full `npm test` (run-tests.mjs): re-run after the fix; see CI output.
