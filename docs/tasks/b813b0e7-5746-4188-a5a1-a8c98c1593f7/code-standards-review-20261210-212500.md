# Code Standards Review — Track A remote-aware review (b813b0e7)

Review date: 2026-12-10
Base compared: `origin/main...HEAD` (branch `kb/b813b0e7-5746-4188-a5a1-a8c98c1593f7`)
Standards reviewed against: `./docs/KB Code Standards.md` plus its vendored
detail `./docs/agent-docs/KB-Code-Standards.md` (§Jsdoc enforced gates) and
the gates those standards name (`npm run check:jsdoc-example`,
`npm run check:one-function`).

## Scope of the diff (code files)

- `api/reviewAssembly.js` — best-effort fetch before head resolution plus new exported `resolveReviewHead`.
- `api/git/remote.js` — new `fetchBranchBestEffort` and `getBranchTrackingState`.
- `api/git/validation.js` — new `isValidRemoteName` and `isValidCommitSha`.
- `api/git.js` — barrel re-exports of the new helpers.
- Tests: `api/git/remote.test.js`, `api/git/validation.test.js`,
  `api/reviewAssembly.head.test.js`, `api/reviewAssembly.staleRefs.integration.test.js`,
  `api/git.test.js` (export-surface count 64 → 68).
- Dependency bump in `api/package.json` and `DEPRECATIONS.md` audit note.

## Result: FAIL — one enforced gate is red because of this branch

`node scripts/check-one-function-per-file.mjs` exits 1 on this branch and
exits 0 on `origin/main` (verified in a detached worktree of `origin/main`).
The failure names `api/git/remote.js` with 6 top-level named functions
(`hasRemote`, `pushBranchIfRemote`, `fetchBranchBestEffort`,
`getBranchTrackingState`, `convergeDivergedBranch`,
`syncDefaultBranchToRemote`). The file is not in
`scripts/allowlists/one-function-per-file.json`.

Why this is attributable to the branch and not merely pre-existing debt:

- On `origin/main` the same file passes only because the gate's comment and
  string masking mis-parses the old inline remote-name regex, so the counter
  sees 1 function. This branch replaces that inline check with
  `isValidRemoteName`, so the counter now sees all 6 — and the branch also
  adds 2 new top-level `export function` declarations to the file.
- The vendored standards require one function per file and say new code must
  split the function into its own module instead of allowlisting
  (`docs/agent-docs/KB-Code-Standards.md` §Jsdoc, "One function per file").
  The gate output says the same and names `api/git/remote.js`.

Fix for the next attempt (code change, not docs-only):

1. Split `api/git/remote.js` into one-function-per-file modules (for
   example `api/git/remote/<fn>.js`) with a barrel re-export so callers keep
   one entry point. The new helpers (`fetchBranchBestEffort`,
   `getBranchTrackingState`) must each live in their own file.
2. Re-run `npm run check:jsdoc-example` and `npm run check:one-function`
   (both must exit 0) and the tests below before re-requesting review.
3. Alternative only if the team accepts it: allowlist `api/git/remote.js`
   with a q13 note that the file already held multiple functions before the
   gate landed. The gate message discourages this path, so splitting is the
   preferred fix.

## Checks that passed

- `npm run check:jsdoc-example` passes (678 missing vs 680 grandfathered).
  Every new export (`fetchBranchBestEffort`, `getBranchTrackingState`,
  `resolveReviewHead`, `isValidRemoteName`, `isValidCommitSha`) carries
  `MARK` plus `@description` plus `@example` directly above the export.
- Tests sit next to the code they test, per the co-location rule: unit and
  integration tests for `remote`, `validation`, and `reviewAssembly` live in
  `api/git/` and `api/`.
- New function names start with verbs (`fetch`, `get`, `resolve`, `is`) and
  use descriptive names; no classes were added; each new function has a single
  responsibility; comments explain why (for example why the explicit refspec
  fetch is used, and why `syncBranchWithUpstream` is deliberately not called).
- Tests were run and are green: `reviewAssembly.head.test.js` (11),
  `git/validation.test.js` (13), `reviewAssembly.staleRefs.integration.test.js`
  (8, including the Runner-pushes-with-stale-local-ref case),
  `git/remote.test.js`, and `git.test.js` (84). 119 tests passed across the
  last run of the three files together.

Key files: `api/git/remote.js`, `api/reviewAssembly.js`,
`scripts/check-one-function-per-file.mjs`,
`scripts/allowlists/one-function-per-file.json`.
