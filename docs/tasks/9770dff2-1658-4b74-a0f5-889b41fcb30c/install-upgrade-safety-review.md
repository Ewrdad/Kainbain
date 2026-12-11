# Install-upgrade safety review (S2 change)

Reviewed the branch diff (`api/reviewAssembly.js`, `api/work/taskBaseBranch.js`,
plus tests) against `origin/main` for anything that would break an existing
install on update.

- No dependency, config, or schema change: `package.json`, `package-lock.json`,
  Dockerfile, and deploy scripts are untouched by the branch. No store or
  project file format changes, so no migration is needed for old data.
- No new imports that could be missing on an install: `git`, `hasRemote`,
  `isBranchMergedInto`, and `isBranchContentLanded` all already exist in the
  `api/git.js` barrel on main.
- Public API is backward compatible: `resolveReviewBase` keeps its string
  contract as a wrapper over the new `resolveReviewBaseInfo`. New payload
  fields (`baseFallback`, `intendedBase`, optional `baseFallbackNote` or
  `baseNote`) are additive only; the route schema uses
  `additionalProperties: true`, and the frontend reads `reason` and
  `baseBranch` only (extra fields ignored, `origin/<base>` passes
  `escapeRef`). Empty-state payloads are unchanged.
- New git work fails closed: every new call (fetch, adopt, ahead-check,
  contained-check) is wrapped in try/catch, and `git()` has a 60s hard
  timeout, so an offline or wedged-remote install degrades to the previous
  base instead of failing the review.
- `ensureBaseBranchExists` refactor preserves semantics: the fetch-and-probe
  moved into a shared `fetchOriginBaseRef` helper with the same condition
  (remote exists, fetch best-effort, verify `origin/<base>`); the single
  creation site and race semantics are unchanged.
- Targeted suites pass: `reviewAssembly.integration.test.js`,
  `reviewAssembly.test.js`, and `work/taskBaseBranch.test.js` all green
  (78 tests). The prior automated-test failure report was an unrelated
  `dompurify` advisory, since fixed by the frontend bump; API unit tests
  passed there too.

Verdict: the change is safe for existing installs on update. PASS.
