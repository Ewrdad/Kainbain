# Implementation Plan — Remote-aware review path (Track A: best-effort fetch)

Task: `b813b0e7-5746-4188-a5a1-a8c98c1593f7`
Parent bug: `278cd8c8` ("PR view is just showing as blank for all MRs")
Date: 2026-12-01

## 0. Goal, symptom, root cause

**Goal:** make `GET /projects/:projectId/tasks/:taskId/review` ("Files Changed")
remote-aware so Runner-pushed commits appear, via Track A only: a best-effort
`git fetch origin` plus remote-tracking head selection.

**Symptom (parent bug):** review returns HTTP 200 with `files: []`,
`aheadBy: 0`, `behindBy: 0`, and the UI shows the empty-state text
("Nothing to review yet", `frontend/src/components/tasks/TaskReviewPage.jsx:442`).

**Root cause (prior research):** the review diff reads LOCAL refs only and
never fetches. Agent stages run on Runners (default `runnerExecutionOnly`,
`api/flow/execution/executeStage.js:227-251`) and push to `origin`
(`runner/gitOps.js` `commitAndPush`), so the local `kb/<task>` ref can sit at
the base tip while the real commits live on `origin/kb/<task>`. A temp-repo
repro confirmed it: no-fetch backend diff is empty (`0 0`) while `ls-remote`
shows the agent commit; after fetch the diff shows the file (`0 1`).

**Scope pins (from the task brief, non-negotiable):**

- Best-effort `git fetch origin` (updates remote-tracking refs only;
  documented as a deliberate, minimal exception to the review module's
  no-mutation contract).
- Resolve `head = origin/<taskBranch>` and use it as the diff head whenever
  it is ahead of or diverged from local `refs/heads/<taskBranch>`.
- Never fast-forward local `refs/heads`, never merge, never touch the
  working tree.
- Keep the D2 snapshot-commit path local-only.
- Never call `syncBranchWithUpstream` (`api/git/merge.js:193`) from the
  review path: when the branch is checked out it runs `mergeBranch` and
  mutates the tree.

**Primary seam:** `buildTaskReview` in `api/reviewAssembly.js` (~lines
447-465, where `baseSha`/`headSha` resolve and `loadDiffSection` runs);
optionally `api/routes/review.js:185` as an outer seam. Key neighbours:
`api/git/status.js:68-71` (`branchExists` is local-only `rev-parse`),
`api/work/taskBranches.js:651-780` (`ensureTaskBranchRef` is create-only,
never syncs).

## 1. Survey decisions (grill-me survey, SURVEY.md)

`SURVEY.md` Round 1 asked six questions. No answers were recorded in the
file (`"answers": {}`), so this plan binds each question to the decision
stated in the task brief (rq1 approved the remote-aware direction; rq2 and
r2q2 approved best-effort fetch with the strongest consensus → Track A only).
The implementer must treat the table below as settled and must not re-litigate
it during implementation; any deviation needs a new survey round.

| Survey Q | Question (short) | Decided answer | Rationale / source |
|---|---|---|---|
| q1 | When to refresh remote knowledge | On every review load, best-effort, before head resolution | Track A consensus; simplest and always up to date. Note: it must complete (or time out quickly) *before* the diff is computed, not race it in the background — otherwise the first load after a push still renders stale. |
| q2 | How much to download | Task branch only (scoped fetch) preferred; full `fetch origin` acceptable fallback | Brief says `git fetch origin`; q2's minimal option is faster and lower-risk. Step R1 (below) settles the exact command empirically. Either way only tracking refs move. |
| q3 | Remote unreachable | Silently fall back to local and render as before; never break the page | "Best-effort" by definition; a warning banner is explicitly out of Track A scope (possible follow-up). Log at debug/warn level only. |
| q4 | Remote ahead/diverged — which copy wins | Always prefer `origin/<taskBranch>` when ahead of OR diverged from local | Shows the newest agent work; matches brief exactly. Local-only commits in the diverged case stay reachable via the local ref and the preserved-diff path — they are not destroyed, just not shown. |
| q5 | Read-only rule | Yes — never move the local branch, never touch commits or working files | Unanimous safety rule; fetch updates `refs/remotes/*` only. Document as a deliberate minimal exception to the "never mutates refs to compute a diff" module contract. |
| q6 | D2 checkpoint commit | Stays local-only, never pushed | Brief pins this; the snapshot path (`commitAllIfNeeded` region, `reviewAssembly.js` ~380-433) must not change behaviour. |

Out of scope per survey + brief: explicit refresh button (q1 option 3),
fetch-all-branches-and-tags as a requirement (q2 option 2), error page on
fetch failure (q3 option 3), local-wins-on-divergence and union views (q4
options 2-3), moving the local ref forward (q5 option 2), pushing the
checkpoint (q6 option 2).

## 2. Work ordering principle

Big, risky, and research-shaped work goes first; small mechanical edits go
last. Concretely:

1. **Research spikes (§3)** — settle fetch semantics, head-selection
   semantics, and the seam before writing production code.
2. **Make the change easy (§4)** — behaviour-preserving prep: extract a
   head-resolution seam, add a tested fetch helper, build the multi-clone
   test harness. Each step lands green with zero behaviour change.
3. **Make the change (§5)** — TDD: failing integration test first, then the
   minimal fetch + head-selection implementation, then edge cases.
4. **Assure it (§6)** — test plan, docs plan, rollout/acceptance checks.

## 3. Research spikes first (do these before any production edit)

### R1. Fetch-command semantics spike (biggest unknown — first)

Question: which exact fetch command updates `origin/<taskBranch>` reliably,
quickly, and without side effects in all repo states?

- Candidates: (a) `git fetch origin` (brief's wording); (b) `git fetch
  origin <taskBranch>`; (c) `git fetch origin
  refs/heads/<branch>:refs/remotes/origin/<branch>` (explicit refspec).
- Empirically verify in scratch temp repos (NOT in the project repo): each
  candidate against (i) normal clone, (ii) clone with `remote.origin.fetch`
  narrowed, (iii) repo with no `origin` at all, (iv) branch deleted on
  remote, (v) tag-only updates pending. Record which tracking refs move
  (`git for-each-ref`) and wall time.
- Decide timeout: review is a user-facing GET; propose 10–15 s (shorter
  than the 60 s used by `syncBranchWithUpstream` / `syncDefaultBranchToRemote`),
  and confirm `api/git/exec.js` `git()` honours the `timeout` option on fetch.
- Decide pruning: do NOT pass `--prune` (deleting tracking refs is beyond
  the minimal exception and could hide a deleted-remote-branch state the
  UI might want to report later).
- Output: a short decision note (repo-state matrix + chosen command +
  timeout) appended to this task's docs; the implementation step then just
  applies it.

### R2. Head-selection semantics spike

Question: precisely when does `origin/<taskBranch>` win, and what do the
downstream diff primitives do with a tracking-ref head?

- Verify `diffFiles` / `diffFilePatch` / `diffCommitList` / `revCount`
  (`api/reviewDiff.js`) accept `origin/kb/<id>` as `head` — they take
  opaque ref strings passed to `base...head` / `base..head`, so this
  should be a non-change, but prove it with a scratch repo (especially
  the diverged case: three-dot diff uses merge-base, which is the
  desired "what did the agent change" view).
- Define the win rule with `rev-list --count` both directions:
  - `remoteAhead = rev-list --count local..tracking`
  - `localAhead = rev-list --count tracking..local`
  - Use tracking head iff it resolves AND (`remoteAhead > 0`), i.e.
    strictly-ahead OR diverged (per q4). If tracking ref is missing or
    equal/behind, keep local.
  - Confirm behaviour when the LOCAL ref is missing but the tracking ref
    exists (Runner pushed, backend never created the branch): review
    should render from the tracking ref instead of returning
    "Could not resolve the review refs" — decide whether Track A covers
    this (recommended: yes, it is the same one-line head fallback and
    directly serves "Files Changed shows Runner-pushed commits").
- Output: the win-rule truth table (local tip × tracking tip × missing
  states → chosen head) recorded in docs; implementation applies it.

### R3. Seam + contract decision

- Confirm the seam is INSIDE `buildTaskReview` (between base resolution
  and the `baseSha`/`headSha` + `loadDiffSection` block, `reviewAssembly.js`
  ~442-464), not in `api/routes/review.js:185`: the route is a thin
  pass-through, and placing the logic in `buildTaskReview` keeps every
  caller (route, preserved-diff path, future callers) consistent.
- Confirm what `headSha` in the payload means post-change (it becomes the
  tracking-ref SHA when remote wins — comment anchors in `review.js` use
  `headSha`, so note the implication: anchors follow the displayed head,
  which is correct).
- Draft the one-paragraph contract amendment to the `reviewAssembly`
  header comment ("never checks out or mutates refs to compute a diff"
  → "…except a best-effort fetch that updates only `refs/remotes/*`").
- Output: seam decision + contract wording ready to paste.

## 4. Make the change easy (behaviour-preserving prep)

Each step below must keep the full existing suite green and change no
observable behaviour. Land them in order.

### E1. Extract a head-resolution seam (small refactor)

- Extract the current inline head logic into a helper, e.g.
  `resolveReviewHead(projectCwd, taskBranch)` in `reviewAssembly.js`
  (or a new `api/work/reviewHead.js` if the module is getting crowded —
  prefer staying in `reviewAssembly.js` to keep the diff small):
  today it returns `{ headRef: taskBranch, headSha }` or null.
- `buildTaskReview` calls it; `loadDiffSection` keeps receiving an opaque
  ref string (no signature change needed downstream).
- Add unit tests locking current behaviour: resolves local branch SHA,
  null when unresolvable. Run `api/reviewAssembly.test.js` green.

### E2. Add a best-effort fetch helper in `api/git/remote.js` (new capability, unused yet)

- New export, e.g. `fetchBranchBestEffort(projectCwd, branch, opts)`:
  - Guards: invalid branch name → `{ fetched: false, skipped }`; no
    `origin` (`hasRemote`) → `{ fetched: false, skipped: 'no-remote' }`;
    never throws — fetch failure / timeout → `{ fetched: false,
    skipped: 'fetch-failed', detail }`.
  - Uses the exact command + timeout settled in R1. Updates tracking
    refs only; asserts nothing about `refs/heads/*` or the worktree.
  - Follow the existing warn-only result-shape conventions of
    `syncDefaultBranchToRemote` / `syncBranchWithUpstream` (`{ synced/
    fetched, skipped, detail }`) so callers and log lines look familiar.
- Unit tests with mocked `git` runner (mirror `api/git/remote.test.js`
  style): no-remote short-circuit, invalid branch, success, failure,
  timeout. Also an integration-style test against a real temp repo pair
  proving `refs/heads/*` and the worktree are untouched (compare
  `for-each-ref` + `git status --porcelain` before/after).

### E3. Build the multi-clone test harness (test-only)

- Extend the fixture style of `api/reviewAssembly.integration.test.js`
  (`initRepo`, `commitFile`, `makeDeps`, `makeTask`, temp-dir cleanup)
  with helpers for the Track A topology: bare `origin` + backend clone
  + runner clone. Put them in the new test file (§5) first; extract to a
  shared helper only if a second file needs them (YAGNI otherwise).
- Prove the harness reproduces the bug shape BEFORE the fix: backend
  local `kb/<task>` at base tip, runner commit pushed to origin,
  backend `git fetch` NOT run → `buildTaskReview` returns `files: []`,
  `aheadBy: 0` (this is the pre-fix assertion the acceptance criteria
  require to fail post-fix — record it as a committed test expectation
  that flips).

## 5. Make the change (TDD)

### T1. Failing integration test first (red)

- New file `api/reviewAssembly.staleRefs.integration.test.js` per the
  brief's GUIDE-cause1 recipe:
  1. `git init --bare origin`; clone to `backend` and `runner`.
  2. Backend: initial commit on `main`, create `kb/<task>` at base tip,
     push `main` (and optionally the task branch at base) so `origin`
     exists as a remote.
  3. Runner: commit `src.js` on `kb/<task>`, push `kb/<task>` to origin
     (mirrors `runner/gitOps.js` `commitAndPush` `branch:branch` push).
  4. Backend: do NOT fetch — local `kb/<task>` is stale at base tip.
  5. Call `buildTaskReview` with `makeDeps`-style fakes (project
     `{ id, useBranches: true }`, task on `kb/<task>`).
- Assertions (must FAIL pre-fix, PASS post-fix):
  - `review.files` contains `src.js` (the Runner-pushed file).
  - `review.aheadBy === 1` (and `behindBy === 0`).
  - `review.headSha` equals `origin/kb/<task>` tip.
  - Guard assertions: local `refs/heads/kb/<task>` still at base tip
    (no FF), worktree clean/untouched, `ls-remote` state unchanged in
    the sense that the test performed no push (assert via `git status`
    + ref comparison rather than network calls).
- Run it and confirm RED with the pre-fix signature (`files: []`,
  `aheadBy: 0`).

### T2. Minimal implementation (green)

- In `buildTaskReview`, after base resolution and before SHA resolution:
  1. Best-effort fetch: `await fetchBranchBestEffort(projectCwd,
     taskBranch)` — result ignored except for debug logging (q3:
     silent fallback).
  2. Head selection per the R2 truth table: resolve local SHA and
     `origin/<taskBranch>` SHA; compute ahead/diverged counts; pick
     the head ref (`taskBranch` or `origin/<taskBranch>`).
  3. Feed the chosen head into the existing `headSha` resolution and
     `loadDiffSection(projectCwd, baseBranch, chosenHead)` — no
     downstream changes.
- Update the `reviewAssembly` module header contract comment with the
  R3 wording (fetch exception). Keep the D2 snapshot block and the
  preserved-diff path untouched (q6; preserved path consumes `live`
  which now simply carries the remote-aware head — verify, don't fork).
- Run the new test → GREEN; run existing
  `api/reviewAssembly.integration.test.js` (esp. D2 snapshot +
  preserved-diff tests) and `api/reviewAssembly.test.js` → GREEN.

### T3. Edge-case hardening (same seam, no new architecture)

Add focused cases to the new integration file (or unit tests where a
real repo is unnecessary):

- No remote configured → local-only review, no throw, no hang.
- Fetch failure (break the remote URL, e.g. point `origin` at a
  nonexistent path) → silent local fallback (q3), page still 200.
- Tracking ref missing (never pushed) → local head, unchanged behaviour.
- Remote strictly behind local (local-only commits) → local head.
- Diverged (both sides have unique commits) → remote head per q4; local
  commits survive (assert local ref SHA unchanged).
- Local ref missing but tracking ref present (R2 decision) → renders
  from tracking ref instead of "Could not resolve the review refs".
- Preserved-diff interplay: preservation on + stale local ref → frozen
  baseline still primary, live section now remote-aware; preservation
  off → unchanged legacy shape.
- Timeout: fetch against an unresponsive remote resolves within the R1
  budget and falls back (mark slow/timeout-sensitive so it cannot flake
  CI — prefer a unit test with a mocked runner for the timeout path).

## 6. Assurance plan

### 6.1 Test plan (verification gates, in run order)

1. `npx vitest run api/reviewAssembly.staleRefs.integration.test.js`
   — new file, all green (includes the flipped pre-fix assertion).
2. `npx vitest run api/reviewAssembly.integration.test.js
   api/reviewAssembly.test.js api/reviewDiff.test.js
   api/reviewDiff.integration.test.js api/git/remote.test.js` —
   existing review + git suites, must stay green (D2 snapshot and
   preserved-diff coverage is the regression tripwire).
3. `npm run test:unit` (primary gate per stage guidance) — full suite green.
4. Lint the touched files per repo config (the repo has eslint with
   `security/detect-non-literal-fs-filename` — new test file needs the
   same `eslint-disable` header as the existing integration test).
5. Manual repro (one-time, before/after): rebuild the §5 topology by hand
   in `/tmp`, curl the review endpoint (or call `buildTaskReview` via a
   scratch script) pre-fix → `files: []`, `aheadBy: 0`; post-fix →
   `src.js` present, `aheadBy: 1`; confirm `git ls-remote origin`
   output identical before/after the review call (read-only proof).

### 6.2 Documentation plan

- Code comments (part of the change): `reviewAssembly.js` header
  contract amendment; a short comment at the fetch + head-selection
  block citing Track A, q4/q5, and why `syncBranchWithUpstream` is NOT
  used (merge-mutation hazard).
- `api/git/remote.js`: MARK-doc the new helper per the file's existing
  convention.
- Task docs: append the R1 decision note (command matrix + timeout) and
  the R2 truth table to this task folder so reviewers can audit the
  choices without re-running the spikes.
- No user-facing docs needed (behaviour change is "blank MRs now show
  files"; no new API surface, no new flags).

### 6.3 Acceptance checklist (maps 1:1 to the brief)

- [ ] New `api/reviewAssembly.staleRefs.integration.test.js` passes.
- [ ] Its pre-fix assertion (`files: []`, `aheadBy: 0` with a stale
      local ref) demonstrably fails post-fix (i.e. the test proves the
      fix changed behaviour — show the red→green run).
- [ ] Existing `api/reviewAssembly.integration.test.js` fully green
      (D2 snapshot + preserved-diff tests unbroken).
- [ ] Post-rollout: re-open a previously blank MR → Files Changed
      populated, `aheadBy > 0`.
- [ ] Post-rollout: `ls-remote` unchanged by review loads (fetch-only proof).

## 7. Step-by-step checklist (execution order with rough sizes)

| # | Step | Size | Done when |
|---|---|---|---|
| R1 | Fetch-command semantics spike | M | Decision note with matrix + command + timeout |
| R2 | Head-selection semantics spike | S | Truth table incl. missing-local-ref decision |
| R3 | Seam + contract wording decision | XS | Seam confirmed, comment text drafted |
| E1 | Extract `resolveReviewHead` seam (no behaviour change) | S | Existing review tests green, new unit tests green |
| E2 | Add `fetchBranchBestEffort` + tests (unused) | M | `remote.test.js` green incl. no-throw cases |
| E3 | Multi-clone test harness reproducing the bug shape | S | Harness shows `files: []`, `aheadBy: 0` pre-fix |
| T1 | Write failing `staleRefs` integration test | S | RED with the pre-fix signature |
| T2 | Implement fetch + head selection | S | New test GREEN, existing suites GREEN |
| T3 | Edge-case hardening | M | All §5 edge cases covered and green |
| A1 | Full `test:unit` + lint + manual repro | S | §6.1 gates 1-5 pass |
| A2 | Docs (comments, helper MARK-doc, decision notes) | XS | §6.2 complete |

Total: roughly 2–4 focused sessions; R1+E2 dominate. If R1 shows the
brief's plain `git fetch origin` is already optimal, E2 shrinks to XS.

## 8. Risks and mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Fetch latency slows the review GET | Medium | Short R1-settled timeout; best-effort fallback; scoped-to-branch fetch keeps it to one ref. |
| `git fetch origin <branch>` does not update the tracking ref in some configs | Medium | R1 verifies empirically; fall back to explicit refspec or full `fetch origin`. |
| Review-page load storms hammer the remote | Low | Fetch is cheap (one branch, deltas only) and failure is silent; no retry loop — one attempt per review build. |
| Diverged-view confusion (reviewer expects local-only commits) | Low | q4 settled remote-wins; local commits are preserved (never reset), and the preserved-diff path still shows baselines. |
| Touching `syncBranchWithUpstream` by accident | Low | Explicit non-goal in §0 + code comment at the call site; review checklist item. |
| Flaky network-dependent tests in CI | Medium | Real-network tests use `file://`/local-path remotes only (fast, hermetic); timeout/failure paths use broken-URL remotes or mocked runners. |
| `headSha` change breaks comment anchors | Low | Anchors already key off the displayed `headSha`; remote-wins makes anchors follow the displayed head, which is the correct semantics. R3 confirms. |

## 9. Explicit non-goals (do not build)

- Track B/C or any alternative to best-effort fetch (no survey mandate).
- Refresh button, polling, or background sync jobs.
- "Remote unreachable" warning banner (q3 chose silent fallback).
- Moving/FF-ing local refs, merging, or pushing anything from review.
- Pushing the D2 checkpoint commit (q6).
- Fetching all branches/tags as a requirement.
- Union local+remote diff views.
