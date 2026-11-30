# Stage review — docs accuracy check (task 278cd8c8-6d84-44df-b63d-9363b07d933f)

Re-run 2026-11-30 after RESPONSE_SURVEY answers populated and TICKETS.md added.
Reviewed `WIDE_NET_ANALYSIS.md`, `SURVEY.md`, `RESPONSE.md` (incl. round-2 addendum),
`RESPONSE_SURVEY.md` (round 1 rq1–rq11 + round 2 r2q1–r2q8), `GUIDE-cause1..5-*.md`,
`PROD_VERIFICATION.md`, `PROD_VERIFICATION_RESULTS.md`, `REPLICATION_GUIDES.md`,
`TICKETS.md`, `task-spec-20261127-192121.md`, plus direct reads of cited code
(`api/git/status.js`, `api/reviewAssembly.js`, `api/reviewDiff.js`,
`api/git/merge.js`, `api/work/taskBranches.js`, `api/flow/execution/executeStage.js`,
`frontend/src/components/tasks/TaskReviewPage.jsx`).

Prior substantive failure `peer-review-failure-20261130-094517.md` (criteria 3–4,
empty answers) is resolved below. The five later failures
(`...-171629` … `...-171754`, `[Harness Run Error] model muse-ember-1.0 does not exist`)
are harness infrastructure errors, not content rejections.

## 1) Source of the bug accurately found — PASS

Cause 1 (review diff reads local refs only, never fetches) is code-verified,
not hypothetical:

- `branchExists` = `git rev-parse --verify refs/heads/<branch>` (local only),
  `api/git/status.js:68-71` (`refs/heads/...`), read directly.
- `resolveReviewBase` silent fallback to repo default when preferred base has
  no local ref, `api/reviewAssembly.js:90-111` (`branchExists(preferred)` then
  `defaultBranch`), read directly.
- `ensureTaskBranchRef` is create-only: existing ref returns at `:715-748`
  ("already exists — no checkout performed"), missing refs created from base
  tip at `:751-767`, `api/work/taskBranches.js`; only `ensureTaskBranch` at
  `:604` calls `syncTaskBranchToRemoteBestEffort`. Read directly.
- No `fetch` in `api/reviewAssembly.js`, `api/routes/review.js`,
  `api/reviewDiff.js`, `api/git/status.js` — `grep` returns zero hits;
  the only review-adjacent fetch is on the merge path
  (`api/flow/runnerRoutes.js:219` `fetch --prune origin` and
  `api/git/merge.js:216`). Matches docs.
- `runnerExecutionOnly` gate, `api/flow/execution/executeStage.js:242-251`
  (`deferred: "runner-dispatch"`); Runner pushes via `commitAndPush`
  (`runner/gitOps.js:114`) from a worktree refreshed from origin
  (`runner/project.js:900` `refreshWorktreeToRemote`). Matches docs.
- Frontend texts verified: `TaskReviewPage.jsx:440-442`
  (`filteredTaskFilesCount === 0` → `data.reason || "Nothing to review yet..."`)
  and `:444-446` hidden-count hint; `filterTaskFiles`
  (`api/reviewAssembly.js:164-169`) + `isTaskFilePath` re-executed
  (`docs/tasks/t1/SURVEY.md → true`, `src/app.js → false`). `git diff
  --name-status main...HEAD` on this branch lists only `docs/tasks/...`
  paths, confirming cause 3.
- S0-local temp-repo mechanics (`PROD_VERIFICATION_RESULTS.md`:
  `git diff main...kb/task-1` empty, `0 0` counts pre-fetch, `A src.js`,
  `0 1` post-fetch) reproduce the screenshot `↑0 ↓0` signature; the prior
  reviewer independently re-executed them.

Causes 2/3/4 fairly stated (2b silent fallback and 3 filter confirmed above;
4 scoped to opt-in post-merge only via `isReviewDiffPreserved`; 5 correctly
ruled out — screenshot shows server-side `files: []` faithfully rendered,
survey q10 "Reload still blank" not the UI-blank option).

## 2) Solution likely correct, not hallucinated — PASS

`RESPONSE.md` §3 S1–S5 map to verified helpers/files, with the
merge-when-checked-out hazard explicitly handled — a hallucinated plan would
not have caught it:

- `syncBranchWithUpstream` (`api/git/merge.js:193-282`) does `git fetch` at
  `:216`, fast-forwards the local ref via compare-and-swap `update-ref` when
  not checked out (`:277`), and **merges** via `mergeBranch` when
  `current === branch` (`:236-251`). The round-2 addendum correctly warns
  "Do NOT call `syncBranchWithUpstream` blindly from the review path" and
  specifies Track A (best-effort `git fetch origin` + diff `origin/<taskBranch>`
  when ahead/diverged, never fast-forward local refs/merge/checkout) and
  Track B (`ls-remote` detection + ephemeral-clone diff in `os.tmpdir()`,
  or explicit `remoteAhead` + `reason`). Both respect the module contract
  "never checks out or mutates refs to compute a diff"
  (`api/reviewAssembly.js:7`) and keep the D2 snapshot path
  (`:376-440`) local-only.
- S2 targets the verified `resolveReviewBase` fallback (`:90-112`) and mirrors
  `ensureBaseBranchExists` adoption (`api/work/taskBaseBranch.js:92`);
  S3 is frontend-only against the already-carried `filteredTaskFilesCount`
  (`reviewAssembly.js:495-497`, `TaskReviewPage.jsx:434-482`); S4 orders after
  S1 (same file `buildPreservedReview :172-286`); S5 API-vs-UI discriminator
  (`files: []` → server causes, `files: [...]` → cause 5) is valid.
- Test patterns cite real files: `api/reviewAssembly.integration.test.js`
  (temp-repo `initRepo`/`makeDeps`/`makeTask`) and
  `api/work/pipelineBaseBranch.integration.test.js` both exist.

No hallucinated files, helpers, or guards found.

## 3) RESPONSE_SURVEY results don't require major rework — PASS

`RESPONSE_SURVEY.md` now contains full answers (previously `"answers": {}`).
Every answer maps to a pre-specified branch in `RESPONSE.md` round-2 addendum
— deselection closes a ticket, it does not rewrite scope:

- rq1/r2q1 (show real commits) + rq2/r2q2 Variant A (fetch OK) → S1 Track A,
  already specified as recommended. Even "ls-remote only" maps to Track B.
- rq3/r2q3 (show intended base + warn), rq4/r2q4 (specific explanations),
  rq10 (custom bases exist → raise S2 priority) → S2 unconditional design,
  unaffected by whether custom bases exist.
- rq5/r2q5 (hint only) → S3 default; rq9/r2q6 (no concern) → S4 proceeds.
- rq7 {S1,S2,S3,S4} vs r2q7 "All of the above" — only difference is S5
  (insurance test). Dropping S5 closes one ticket; no rework.
- rq8 "Skip S0 and start coding S1/S2 immediately" vs r2q8 "read-only live
  checks permitted" — S0-prod blocks prod rollout only, not coding/ticket
  creation; sequencing is stated per ticket and reorderable at human review.
- rq6 "local only, do not touch prod" (round 1) vs r2q8 "permitted" (round 2,
  later 2026-11-30) — the later answer supersedes; either way S0-prod is a
  `needs-human-approval` gated ticket. No design change.
- rq11 {keep generic text, keep blank for docs-only} vs rq4/rq5/r2q4/r2q5 —
  tension is text-only and maps to independent S2-2a reason / S3 hint scope
  closable at ticket review.

No answer invalidates the cause ranking (1 primary, 3 docs-only subset,
2 custom-base contributor) or forces re-architecture.

## 4) Enough information to create tickets — PASS

`TICKETS.md` contains six self-contained copy-paste tickets (S0-prod, S1, S2,
S3, S4, S5) each with problem, file/line scope, tests, acceptance criteria,
dependencies/parallelism, and labels (`needs-human-approval` on S0-prod only).
S0-local is closed by `PROD_VERIFICATION_RESULTS.md` (no ticket needed).
Human decisions (Track A vs B, S5 include/drop, keep-generic-text) are pushed
to ticket review, which is the normal approval vehicle now that interactive
survey UI is unavailable — ticket creation is not blocked.

## Verdict

1 PASS, 2 PASS, 3 PASS, 4 PASS. No code changes in this stage (docs-only).
