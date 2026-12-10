# Upgrade Impact Review — Track A remote-aware review

Verdict to the stage question (does this change break existing installs on
update?): **No.** The change is backward compatible. No data, store, or
config migration is required.

What changed:

- `api/git/remote.js`: new `fetchBranchBestEffort` (explicit-refspec fetch
  of one branch, updates `refs/remotes/*` only) and `getBranchTrackingState`
  (read-only local-vs-tracking comparison). Both never throw; failures
  resolve to a skipped/empty result. 15s default timeout.
- `api/git/validation.js`: new shared `isValidRemoteName` and
  `isValidCommitSha` helpers. The remote-name rule extracted from the
  previously inlined copies is unchanged (same reject set, plus trim of
  surrounding whitespace). `hasRemote` and `syncDefaultBranchToRemote`
  now call the shared helper.
- `api/git.js`: four additive exports (`fetchBranchBestEffort`,
  `getBranchTrackingState`, `isValidCommitSha`, `isValidRemoteName`).
  No export removed or renamed; surface contract updated 64 -> 68.
- `api/reviewAssembly.js`: `buildTaskReview` fetches the task branch's
  tracking ref before resolving the head, then diffs against
  `origin/<branch>` when it is strictly ahead of the local ref (including
  divergence). Local `refs/heads/*`, merges, and the working tree are
  never touched. `resolveReviewBase` null-safe options change only
  hardens an edge case.
- `api/package.json`: `cross-spawn` range bumped `^7.1.0` -> `^7.1.2`
  (patch, same major). No new dependency added.

Why existing installs do not break on update:

1. No persisted state changes. Review is computed fresh on each GET; the
   only mutation is a remote-tracking ref refresh, which is recomputable
   and safe to leave stale.
2. Installs without an `origin` remote, or whose remote is unreachable,
   offline, or unauthenticated: the fetch is skipped or fails closed
   (`no-remote` / `fetch-failed`) and the review renders exactly as
   before (local refs only). The page cannot 500 on a fetch.
3. Installs with a remote: the only new cost is one single-branch fetch
   (max 15s, capped) on the review GET, bounded by the existing per-repo
   git lock/timeout design. Worst case is slower review loads, not a
   failure. Working trees with uncommitted changes and checked-out task
   branches are untouched because the fetch path never merges.
4. API shape is unchanged for the frontend: same review object; files and
   ahead/behind counts now reflect Runner-pushed commits where present.
   The previously-empty MR case now renders a diff instead of the empty
   state, which is the intended fix.
5. No new config, env vars, git flags, or git-version requirements. The
   explicit refspec fetch is supported by standard git.

Non-blocking note (not an upgrade break): review-page latency could grow
on installs with a slow remote. The 15s timeout bounds it, and the local
fallback still renders. No action required for rollout.

Evidence: `git diff main...HEAD --stat` (api/reviewAssembly.js,
api/git/remote.js, api/git/validation.js, api/git.js, api/package.json,
plus tests). The latest CI failure (`automated-test-2-failure-20261210-203458.md`)
is the Dependency Audit Gate on a new `dompurify` advisory
(`#1251466`/`#1251537`), unrelated to this change and not an upgrade
breakage.

Re-check (docs-only stage, no code changed): the CI report shows Unit
Tests (api/frontend/runner), Linting (api/frontend), Frontend Build,
Security Script Tests, Dependency Check, Proof Hygiene, Binary Guard,
Harness Self-Tests, and Container Tests all PASS; the only failure is
the Dependency Audit Gate on the `dompurify` advisory. The
`api/git/remote.js` split is move-only (same function bodies in
`api/git/remote/*.js`, re-exported under the same names), so existing
importers need no migration. Verdict stands: no upgrade breakage.
