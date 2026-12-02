# Code standards review — Track A remote-aware review (b813b0e7)

Branch `kb/b813b0e7-5746-4188-a5a1-a8c98c1593f7` vs `main` (base `84b32e29`),
reviewed against `docs/KB Code Standards.md`. Scope of api diff: `api/reviewAssembly.js`
(fetch + head resolution), `api/git/remote.js` (`fetchBranchBestEffort`,
`getBranchTrackingState`), `api/git/validation.js` (`isValidRemoteName`,
`isValidCommitSha`), `api/git.js` barrel + `api/git.test.js` front-door contract,
and tests `api/git/remote.test.js`, `api/git/validation.test.js`,
`api/reviewAssembly.head.test.js`, `api/reviewAssembly.staleRefs.integration.test.js`.
Plus audit-gate manifest bumps (cross-spawn 7.1.2, minimatch 11.0.8/11.0.10,
`DEPRECATIONS.md`) and stage docs under this folder.

## Verdict: compliant

- **Understandable language.** New exports use descriptive names
  (`trackingSha`, `remoteAhead`, `localAhead`, `branchLabel`, `headRef`,
  `resolveReviewHead`, `fetchBranchBestEffort`). The old comment saying
  "barrel" was rewritten to "shared git front door", so the
  `NEVER MENTION DESIGN PATTERNS` rule holds — `grep -i factory|barrel|singleton`
  over the new code finds only the pre-existing `SWEEPABLE_BASENAME_PATTERNS`
  identifier. All new exports carry `MARK:`, `@description` (with *why*: refspec
  reason, 15s timeout vs per-repo mutex, never-throw contract, front-door import
  mock reason), `@param`/`@returns`, and `@example`; each `MARK:` block sits
  directly above its `export`. `npm run check:jsdoc-example` passes (678 missing
  vs 680 grandfathered — no new undocumented export).
- **Functional.** No classes or curried pseudo-classes added; helpers are pure
  or side-effect-scoped (`git` calls only), named with verbs, take minimum
  inputs, and single responsibility (`resolveReviewHead` only chooses a ref,
  `getBranchTrackingState` only compares tips). Failures are fail-safe and
  transparent (`{fetched, skipped, detail}`, zero counts), never thrown into a
  GET. Inputs are not mutated (`done()`/`empty()` build fresh objects). The
  deliberate `refs/remotes/*`-only fetch exception is documented at both the
  call site and the module contract, and the change never moves `refs/heads/*`,
  never merges, and never touches the tree — the D2 snapshot block is untouched
  and still local-only.
- **Co-location.** Unit tests sit next to their files
  (`api/git/remote.test.js`, `api/git/validation.test.js`,
  `api/reviewAssembly.head.test.js`, `api/reviewAssembly.staleRefs.integration.test.js`).
  Generic remote-read helpers live in the defining `api/git/remote.js` module
  (imported directly, not via the mocked front door) rather than under
  `api/reviewAssembly/`, matching the existing `api/git/` hierarchy and the
  "lowest common folder" rule; the review-specific `resolveReviewHead` stays in
  `api/reviewAssembly.js`. Extracting `isValidRemoteName`/`isValidCommitSha`
  replaces four inline regex copies (one was a flag-injection guard) — justified
  reuse, not speculative abstraction.
- **Tested.** Lowest level first: pure validation units, mocked remote units
  (fetch refspec, timeout, null opts, corrupt SHA, unreadable counts), head
  truth-table units, then a real-repo integration topology (bare origin +
  backend clone + runner clone) asserting `files` contains `src.js`,
  `aheadBy === 1`, `headSha === remoteTip`, local refs/tree untouched, and
  `ls-remote` unchanged, plus fallback cases (no remote, fetch failure, never
  pushed, local-ahead, diverged, missing local branch, preserved baseline). All
  observed green: `reviewAssembly.staleRefs.integration` (8), `reviewAssembly.head`
  (11), `git/remote` (27), `git/validation` (13), `reviewAssembly` (22),
  `api/reviewAssembly.integration` (13) — 94 tests — plus `api/git.test.js`
  front-door contract (84). ESLint on the eight changed files is clean.
- **Naming convention note.** New functions take positional
  `(projectCwd, branch, opts)` instead of a destructured labelled argument, but
  that matches every sibling in `api/git/remote.js`, `api/git/validation.js`,
  and `api/reviewAssembly.js` (`hasRemote`, `pushBranchIfRemote`,
  `resolveReviewBase`), so consistency wins over the generic pattern.

## Non-blocking observations

1. The audit-gate dependency bumps (cross-spawn/minimatch) and the 24k-line
   `ci-fast-gate-.../unit-tests-frontend.full.log` ride along in the same
   branch, so the diff is larger than "one small change" — but they are
   manifest/log artefacts, not code-standard violations, and the log lives
   under `docs/tasks/` as required.
2. The `resolveReviewHead` `@example` (`localKnown: true => 'origin/...'`)
   only holds when the tracking ref is strictly ahead; it illustrates the
   return shape rather than the full precondition. Minor documentation
   imprecision, not a compliance failure.
