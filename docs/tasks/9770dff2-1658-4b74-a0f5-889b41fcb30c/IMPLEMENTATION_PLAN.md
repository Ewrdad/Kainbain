# IMPLEMENTATION PLAN — S2: review base/destination resolution (intended base + warn on fallback)

Parent bug: 278cd8c8 ("PR view is just showing as blank for all MRs").
Research: RESPONSE.md §3 item S2, TICKETS.md "Ticket S2", GUIDE-cause2-base-branch-mismatch.md.
Survey (docs/tasks/9770dff2-.../SURVEY.md + later rounds recorded in the task brief):

- rq3: approved intended-base-plus-warning.
- rq4: approved explicit "contained in base" message (overrides rq11's "keep generic
  Nothing to review yet" — newer/explicit direction wins; human confirms at ticket review).
- rq10: YES, some pipelines use a custom base branch → hypothesis is LIVE, high priority.
- q1/q2/q3 (round 1, all "Recommended" selected): specific contained-in-base message,
  visible warning naming intended base + fallback, and best-effort fetch before fallback.

## Problem statement

Two failure modes in `api/reviewAssembly.js` `resolveReviewBase` (lines ~90–112):

- **2a — base absorbed head:** the resolved base already contains the task branch
  (`git merge-base --is-ancestor <head> <base>`), so the three-dot diff is empty and
  the PR view renders blank with only the generic empty text.
- **2b — silent fallback:** when the preferred pipeline base
  (`task.baseBranch` → `workflow.baseBranch` → repo default, resolved by
  `resolveTaskBaseBranch` in `api/work/taskBaseBranch.js`) has **no local ref**,
  `resolveReviewBase` checks only `branchExists` (local-only, `refs/heads/<base>`)
  and silently falls through to the repo default with no warning. The header then
  shows the wrong destination branch on custom-base MRs.

`ensureBaseBranchExists` (`api/work/taskBaseBranch.js:92`, adopted at :145–160) already
knows how to fetch and adopt `origin/<base>`, but `resolveReviewBase` never fetches.

## Scope

- `api/reviewAssembly.js` — `resolveReviewBase`, `buildTaskReview` payload.
- `api/work/taskBaseBranch.js` — extract/reuse the fetch-and-adopt logic.
- `api/reviewAssembly.integration.test.js` — new 2a/2b tests (plus unit tests
  `api/reviewAssembly.test.js`, `api/work/taskBaseBranch.test.js` if signatures change).
- Coordination: same file as ticket S1 — S1 lands first; this ticket touches
  different functions (`resolveReviewBase` / payload assembly), parallel coding OK,
  merge carefully.

## Design decisions (locked by survey)

1. Keep `resolveReviewBase(projectCwd, taskBranch, opts)` returning `string|null`
   (existing tests and callers depend on it). Add a new exported
   `resolveReviewBaseInfo(...)` returning
   `{ base, intendedBase, baseFallback, source: 'preferred'|'remote'|'default', note }`;
   `resolveReviewBase` becomes a thin wrapper returning `.base`.
2. **2b:** when the preferred base has no local ref → if `hasRemote(cwd, 'origin')`,
   best-effort `git fetch origin`, then:
   - if `origin/<base>` resolves, **adopt** it exactly like `ensureBaseBranchExists`
     (create local branch at `origin/<base>`; tolerate create races) and return the
     preferred name with `source: 'remote'`. If adoption fails, still return
     `origin/<base>` as a usable diff ref rather than falling back.
   - if still missing → keep the repo-default fallback **but** mark
     `baseFallback: true` and `intendedBase: <preferred>` so the payload warns.
3. **Remote-ahead:** when the local base exists but `origin/<base>` exists and is
   ahead (`rev-list --count <base>..origin/<base> > 0` after the best-effort fetch),
   diff against `origin/<base>` (read-only, no local mutation) and note it.
4. **2a:** in `buildTaskReview`, after resolving `baseSha`/`headSha`, check
   `isBranchMergedInto(projectCwd, baseBranch, taskBranch)` (existing helper in
   `api/git/merge.js`, wraps `merge-base --is-ancestor`). When true, return the
   normal payload shape with empty `files`/`commits` but
   `reason: "task branch is already contained in base branch '<base>'"` instead of
   the generic empty text / `reason: null`. `branchSupported: true`, `baseBranch`
   still set, so the header shows the true destination.
5. Payload additions on fallback: `baseFallback: true`, `intendedBase: <name>`
   (and omit them / `baseFallback: false` otherwise) on every non-empty review
   payload, including the preserved-diff path.

## Step-by-step plan

### Phase 0 — read & confirm (before any edit)

1. Re-read `api/reviewAssembly.js` end to end (done for this plan; re-read fresh at
   implementation time — S1 may have landed in the same file).
2. Read `api/work/taskBaseBranch.js` (`ensureBaseBranchExists` adoption block,
   lines ~92–160) — this is the pattern to mirror.
3. Read `api/git/status.js` `branchExists` (local-only `refs/heads/` check) and
   `api/git/merge.js` `isBranchMergedInto`; confirm `hasRemote`, `git`,
   `createBranch` signatures from `api/git.js` barrel.
4. Read `api/reviewAssembly.integration.test.js` (434 lines; the
   "empty live diff after merge" and "falls back to the repo default when the
   pinned base is gone" tests are the 2a/2b anchors) and `api/reviewAssembly.test.js`
   (mocked-barrel unit tests — keep `resolveReviewBase`'s string return intact).
5. Check `api/routes/review.js` consumers of the payload (`baseBranch`, `reason`)
   so new fields don't break the route; check `api/routes/review.test.js`.
6. Check for an AGENTS.md in `api/` or repo root constraining style/test commands.

### Phase 1 — make the change easy (small, safe refactors first)

7. In `api/work/taskBaseBranch.js`, extract the fetch-and-adopt block from
   `ensureBaseBranchExists` into an exported helper, e.g.
   `tryAdoptRemoteBase(cwd, base)` → `{ adopted: boolean, remoteRef: string|null }`
   (does `hasRemote` → best-effort `fetch origin` → `rev-parse --verify origin/<base>`
   → on success `createBranch(cwd, base, { startPoint: 'origin/<base>' })`,
   tolerating races; never throws). `ensureBaseBranchExists` calls the helper so
   behavior is unchanged; add/extend unit tests in `api/work/taskBaseBranch.test.js`.
8. Add a tiny exported helper for the remote-ahead check, e.g.
   `remoteBaseAhead(cwd, base)` → `git rev-list --count <base>..origin/<base>`
   (0/NaN-safe), either in `taskBaseBranch.js` or inline in `reviewAssembly.js`
   using the `git` barrel — prefer `taskBaseBranch.js` to keep git-shaping in one
   module.
9. Write the new integration tests **first** (they will fail): see Phase 3.

### Phase 2 — implement 2b in `resolveReviewBase`

10. In `api/reviewAssembly.js`, add `resolveReviewBaseInfo(projectCwd, taskBranch, opts)`:
    - `preferred = normalizeBaseBranchName(opts.baseBranch)`; if valid and
      `preferred !== taskBranch`:
      - if `branchExists(cwd, preferred)` → check remote-ahead (step 3 of design):
        after best-effort fetch, if `origin/<preferred>` is ahead of local
        `preferred`, return `{ base: 'origin/<preferred>', source: 'remote', ... }`,
        else `{ base: preferred, source: 'preferred' }`.
      - else → `tryAdoptRemoteBase(cwd, preferred)`; on adoption (or even when only
        `origin/<preferred>` exists but local create raced/failed) return the
        preferred name (or `origin/<preferred>`) with `source: 'remote'`,
        `baseFallback: false`.
      - if still missing → fall through to default **with**
        `baseFallback: true, intendedBase: preferred`.
    - default resolution unchanged (unborn-repo guard: never return `taskBranch`).
11. Rewrite `resolveReviewBase` as `const info = await resolveReviewBaseInfo(...); return info.base;`
    — signature and string return unchanged, so existing unit tests pass untouched.
12. In `buildTaskReview`, call `resolveReviewBaseInfo` instead of
    `resolveReviewBase` (both call sites: ~line 346 preserved-branch path and
    ~line 443 main path) and thread `baseFallback`/`intendedBase` into every
    returned payload (normal, preserved, and the preserved fallback payload).
    When `baseFallback` is true, also set a human-readable
    `baseFallbackNote: "Intended base branch '<intendedBase>' was not found locally or on origin; showing the diff against '<base>' instead."`
    so the UI can warn without new client logic.

### Phase 3 — implement 2a (contained-in-base message)

13. In `buildTaskReview`, after `baseSha`/`headSha` resolve (and before/around
    `loadDiffSection`), run
    `const contained = await isBranchMergedInto(projectCwd, baseBranch, taskBranch).catch(() => false)`.
    - Import `isBranchMergedInto` from `./git.js`.
    - When `contained` is true (non-preserved path): return the standard payload
      with `files: []`, `commits: []`, `aheadBy: 0`, `behindBy` from `revCount`,
      `reason: "task branch is already contained in base branch '<baseBranch>'"`.
      Keep `baseBranch`/`baseSha`/`headSha` populated so the header still shows
      the true base.
    - Preserved path (`buildPreservedReview`) already renders the frozen diff;
      leave its `reason: null` behavior, but still surface `baseFallback` fields.
14. Update the existing integration test "shows an empty live diff after merge when
    preservation is off" to also assert the new explicit `reason` (2a is partly
    covered by it).

### Phase 4 — tests (2a/2b cases from GUIDE-cause2)

15. Extend `api/reviewAssembly.integration.test.js` with a new describe block using
    a **bare origin remote** (init repo, `git init --bare origin.git`, add remote,
    push `main`) so `origin/<base>` scenarios are real:
    - **2b-adopt:** push custom base `feature/base` to origin only (no local ref);
      task branch `kb/task-1` created from `origin/feature/base`; task pinned
      `baseBranch: 'feature/base'` → `resolveReviewBase(dir, 'kb/task-1', { baseBranch: 'feature/base' })`
      resolves to `'feature/base'` (local adopted after fetch) and
      `buildTaskReview` payload has `baseBranch === 'feature/base'`,
      `baseFallback` falsy. This is the acceptance case: header base equals the
      pipeline destination on custom-base MRs.
    - **2b-fallback-warn:** preferred base exists nowhere (local or origin) →
      resolves to `'main'`, payload has `baseFallback: true`,
      `intendedBase: 'feature/gone'`, and `baseFallbackNote` names both branches.
      Update the existing "falls back to the repo default when the pinned base is
      gone" test to assert the new fields (silent fallback never occurs when the
      base exists on origin).
    - **2b-remote-ahead:** local `feature/base` exists but `origin/feature/base` is
      ahead (push an extra commit to origin only) → resolved base diffs against
      `origin/feature/base` (assert via `resolveReviewBaseInfo(...).source === 'remote'`
      or payload `baseBranch`/note), no silent use of stale local base.
    - **2a:** merge `kb/task-1` into `main` (preservation off) →
      `review.reason` === `"task branch is already contained in base branch 'main'"`,
      `files` empty, `baseBranch === 'main'`, `branchSupported === true`.
    - **2a with custom base:** merge task branch into `feature/base` (custom
      pipeline base) → reason names `'feature/base'`, not `main`.
16. Unit tests: extend `api/reviewAssembly.test.js` for `resolveReviewBaseInfo`
    shape (mocked barrel — mock `hasRemote`/`git`/`createBranch` accordingly) and
    `api/work/taskBaseBranch.test.js` for the extracted `tryAdoptRemoteBase`
    helper (adopt / race / no-remote / no-remote-ref cases).
17. Run targeted suites:
    - `cd api && npx vitest run reviewAssembly.integration.test.js`
    - `cd api && npx vitest run reviewAssembly.test.js work/taskBaseBranch.test.js routes/review.test.js`

### Phase 5 — full verification

18. Run the full unit/integration gate the repo uses for the runner test suite
    (see `scripts/run-tests.mjs` gate list / `npm run test:unit` in `api/`):
    full suite must be green.
19. Manual/smoke acceptance: on a custom-base MR, the review payload header
    `baseBranch` equals the pipeline destination branch; when the base exists only
    on origin, no fallback occurs (adopted after fetch); when it exists nowhere,
    `baseFallback: true` + `intendedBase` are present (warning visible); when the
    branch is merged, the explicit contained-in-base reason renders instead of a
    blank view.
20. If any UI string renders the reason (frontend `frontend/`), confirm the new
    `reason`/`baseFallbackNote` strings display as-is (no frontend change required
    for this ticket — payload contract only — but verify nothing asserts
    `reason === null` on the merged path; `api/routes/review.test.js` lines ~242/258
    assert truthy reasons already).

### Phase 6 — documentation

21. Update MARK docstrings on `resolveReviewBase`/`resolveReviewBaseInfo` and
    `ensureBaseBranchExists`/`tryAdoptRemoteBase` to document the fetch-adopt
    behavior, `baseFallback`/`intendedBase` payload fields, and the
    contained-in-base reason string.
22. Note the rq11-vs-rq4 conflict resolution in the ticket folder
    (`docs/tasks/9770dff2-.../`) for the human reviewer: specific message
    implemented per newer/explicit direction.
23. Update CHANGELOG.md only if the repo convention requires it for api behavior
    changes (check `api/changelog.test.js` expectations first).

## Acceptance checklist

- [ ] New 2a/2b integration tests pass (`npx vitest run reviewAssembly.integration.test.js`).
- [ ] Full suite green.
- [ ] Header base (`payload.baseBranch`) equals pipeline destination on custom-base MRs.
- [ ] Silent fallback never occurs when the base exists on origin (adopted via
      best-effort fetch); when it exists nowhere, `baseFallback: true` +
      `intendedBase` are set and the note names intended base and fallback.
- [ ] Merged/contained task branch yields the explicit reason
      "task branch is already contained in base branch '<base>'" instead of a
      blank/generic view.
- [ ] `resolveReviewBase` string-return contract preserved (existing unit tests
      untouched and passing).
