# Stage review — S2 review base/destination resolution (2026-12-11)

Reviewer: PR-review stage. Method: read the plan, the code, and the tests, then ran the suites
instead of trusting the reports.

## What was checked

- `api/reviewAssembly.js`: `resolveReviewBaseInfo` (preferred → adopt `origin/<base>` after
  best-effort fetch → fallback with `baseFallback: true` + `intendedBase` + note),
  `resolveReviewBase` thin wrapper preserving the string contract, remote-ahead read-only
  `origin/<base>` diff, `readContainedInBase` (ancestry + content) with the explicit reason
  `task branch is already contained in base branch '<base>'`, fields threaded into every
  non-empty payload path including preserved.
- `api/work/taskBaseBranch.js`: shared `fetchOriginBaseRef` used by both
  `ensureBaseBranchExists` and new `tryAdoptRemoteBase`; `remoteBaseAhead` fail-closed to 0.
- Tests: 2a (contained, incl. custom base and squash), 2b-adopt, 2b-fallback-warn,
  2b-remote-ahead present in `api/reviewAssembly.integration.test.js`; unit coverage in
  `api/reviewAssembly.test.js` and `api/work/taskBaseBranch.test.js`.
- Prior reports: `IMPLEMENTATION_PLAN.md`, `rq11-vs-rq4-decision.md`, `standards-review.md`,
  `automated-test-2-failure-20261211-163003.md`.

## Results

- Targeted suites just re-run: `reviewAssembly.integration.test.js` (18), `reviewAssembly.test.js`
  (30), `work/taskBaseBranch.test.js` (30) — 78 passed. `routes/review.test.js` — 20 passed.
- Full CI (2026-12-11 report): api/frontend/runner unit tests, both lints, frontend build, security
  script tests all PASS. The single FAIL was the Dependency Audit Gate on a transitive frontend
  `dompurify` advisory — unrelated to this ticket's files.
- Plan compliance: all of 2a/2b implemented as specified, including the remote-ahead case and the
  rq11-vs-rq4 conflict resolved per the newer/explicit direction (specific message wins).
- Standards: JSDoc + MARK + `@example` on new exports (per `standards-review.md`); shared
  fetch helper avoids duplication; fail-closed git helpers; string-return contract preserved.
  One non-blocking nit already recorded there (`remoteBaseAhead` noun name).
- No conflict markers or S1-collision damage in the shared file; docs updated (decision note +
  standards review). No UI change needed (payload-only); no screenshots applicable.

## Conclusion

Achieves the goal, follows the plan, meets standards, is easy to modify, adds no tech debt,
docs are updated. Suitable to integrate.
