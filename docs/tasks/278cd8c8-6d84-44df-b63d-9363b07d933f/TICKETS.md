# TICKETS — follow-ups for "PR view is blank for all MRs" (task 278cd8c8-6d84-44df-b63d-9363b07d933f)

Copy-paste drafts for the human reviewer. Source of truth for scope/tests is
`RESPONSE.md` §3; each ticket below is self-contained. Labels:
`needs-human-approval` = do not execute until a human grants it in the ticket.

Parallelism: S0-prod, S1, S2, S3, S5 can all proceed in parallel. S4 starts
after S1 (same file, `api/reviewAssembly.js`). S0-prod gates prod rollout
only — never coding or ticket creation. S0-local is already done (recorded in
`PROD_VERIFICATION_RESULTS.md`) and has no ticket.

---

## Ticket S0-prod — Read-only prod confirmation on 2–3 blank-review MRs

**Labels:** `needs-human-approval`, `verification`, `no-code`
**Depends on:** nothing. **Blocks:** prod rollout of S1/S2 (not their coding).

**Do not execute until a human approves this ticket.** All commands are
read-only (`PROD_VERIFICATION.md` §§1–4,6): review-API `GET`s, `git rev-parse`,
`git ls-remote`, `git cat-file -e`, log reads. Never `git fetch` in the prod
checkout, never create tasks, dispatch stages, approve, or merge.

**Steps:**

1. Pick 2–3 blank-review MRs across affected projects (per survey q9
   "Multiple projects"); include one docs-only MR and, if any pipeline has a
   custom destination, one custom-base MR.
2. Per MR, capture: review payload shape, local vs `ls-remote` task ref,
   effective base + local-vs-remote base, preserve flag + baseline SHA
   resolvability, runner-vs-embedded evidence.
3. Map each MR to a cause via the `RESPONSE.md` §2b decision tree.

**Acceptance criteria:**

- `PROD_VERIFICATION_RESULTS.md` "S0-prod" table filled (one row per MR, all
  columns, verdict per MR).
- Expected per current evidence: cause 1 on runner-executed code MRs, cause 3
  on docs-only MRs; 2a/2b/4/5 only in their narrow slices.

---

## Ticket S1 — Make the review path remote-aware (primary fix, cause 1)

**Labels:** `bug`, `backend`, `recommended`
**Depends on:** nothing (human picks Track A or B at review). **Blocks:** S4.

**Problem:** `buildTaskReview` diffs local refs only and never fetches, so
Runner-pushed commits on `origin/kb/<task>` are invisible; review shows
`files: []`, `↑0 ↓0`. Proven by the S0-local repro.

**Scope (`api/reviewAssembly.js`, ~`:447-465`; optionally
`api/routes/review.js:185` as seam):**

- **Track A — best-effort fetch (RECOMMENDED; needs "fetch OK" decision):**
  `git fetch origin`, then diff head = `origin/<taskBranch>` when ahead of /
  diverged from local `refs/heads/<taskBranch>`. Document the fetch as a
  deliberate minimal exception to the module's no-mutation contract.
- **Track B — no fetch in prod checkout (if fetch is refused):** `git
  ls-remote` divergence check; when diverged, compute the diff in an ephemeral
  clone (`os.tmpdir()`, fetch there, diff, delete); fallback detect-and-explain
  payload (`remoteAhead: true`, `remoteSha`, explanatory `reason`).
- **Never:** fast-forward local `refs/heads/`, merge, check out, or touch the
  working tree from the review path. **Do NOT call `syncBranchWithUpstream`
  blindly** — it merges when the branch is checked out (`api/git/merge.js`).
  Keep the D2 snapshot path local-only.

**Tests (TDD first):** new `api/reviewAssembly.staleRefs.integration.test.js`
per `GUIDE-cause1-stale-local-refs-no-fetch.md` (assert `files` contains
`src.js`, `aheadBy === 1` with stale local ref; Track B adds a
`for-each-ref`-identical assertion + `remoteAhead` case). Existing
`api/reviewAssembly.integration.test.js` must keep passing.

**Acceptance criteria:**

- New integration test(s) pass; pre-fix assertion (`files: []`, `aheadBy: 0`)
  fails post-fix.
- `cd api && npx vitest run reviewAssembly.integration.test.js` green.
- Post-rollout S0-prod re-check on a previously blank MR: `files` populated,
  `aheadBy > 0`, `ls-remote` unchanged.

---

## Ticket S2 — Fix base/destination resolution + fallback warning (cause 2)

**Labels:** `bug`, `backend`, `recommended`
**Depends on:** nothing (coordinate with S1 — same file, S1 lands first).
**Blocks:** nothing.

**Problem:** `resolveReviewBase` (`api/reviewAssembly.js:90-112`) checks only
local refs and silently falls back to the repo default; a base that absorbed
the head yields an empty three-dot diff with the generic "Nothing to review
yet" text. This is the "different pipeline destinations" hypothesis.

**Scope (`api/reviewAssembly.js` `resolveReviewBase`;
`api/work/taskBaseBranch.js`):**

1. When the preferred base has no local ref, try `origin/<base>` after a
   best-effort fetch (mirror `ensureBaseBranchExists` adoption); if still
   missing, keep the fallback but add `baseFallback: true` + `intendedBase` to
   the payload. Respect the S1 track decision (no fetch in prod checkout
   under Track B — use `ls-remote`/ephemeral clone there too).
2. When the resolved base already contains the head (`merge-base
   --is-contains`), return an explicit `reason` ("task branch is already
   contained in base branch '<base>'") instead of the generic empty text.
3. Consider `origin/<base>` when the remote base is ahead of the local base.

**Tests:** extend `api/reviewAssembly.integration.test.js` with the 2a/2b
cases from `GUIDE-cause2-base-branch-mismatch.md`.

**Acceptance criteria:**

- New 2a/2b tests pass; full `reviewAssembly.integration.test.js` green.
- Header base equals the pipeline destination on custom-base MRs; silent
  fallback never occurs when the base exists on origin (S0-prod re-check).

---

## Ticket S3 — Surface hidden task files for docs-only MRs (cause 3, UX)

**Labels:** `ux`, `frontend`, `optional`
**Depends on:** nothing. **Blocks:** nothing.

**Problem:** docs-only/no-code stages render a bare blank Files Changed by
design (content lives in REPORTS), which looks identical to the bug.

**Scope (`frontend/src/components/tasks/TaskReviewPage.jsx`, empty-state block
`:434-482`; no API change — payload already carries `filteredTaskFilesCount`):**
when `filteredTaskFilesCount > 0`, show a prominent hint ("N task file(s)
hidden from this view — see REPORTS") instead of the bare empty state; optional
"show task files" toggle (human decides at review; hint-only is the default).

**Tests:** frontend vitest (`npm run test --prefix frontend --
TaskReviewPage`) with mocked `files: []`, `filteredTaskFilesCount: 2`,
populated `reports` → hint renders, generic "Nothing to review yet" does not.

**Acceptance criteria:**

- New frontend test passes; on this branch (diff is only
  `docs/tasks/278cd8c8-…/` files) the review page shows the hint.

---

## Ticket S4 — Harden the preserved-diff baseline path (cause 4, after S1)

**Labels:** `bug`, `backend`, `optional`
**Depends on:** S1 (same file — implement after S1 lands). **Blocks:** nothing.

**Problem:** post-merge preserved reviews go blank when baseline SHAs exist
only on the remote (fetch never happens), or fall back silently.

**Scope (`api/reviewAssembly.js` `buildPreservedReview`, `:172-286`):**
before declaring `frozen = null`, attempt the same remote-aware resolution as
S1 (Track A fetch or Track B ephemeral clone) so remote-only SHAs resolve;
keep the live-diff fallback with `preserveNote`, adding note text for the
unresolvable-SHA case.

**Tests:** add the cause-4 × cause-1 case from
`GUIDE-cause4-preserved-baseline.md`; existing preserved-diff coverage
(shallow/GC fallback, deleted branch, `newSinceMerge`) must keep passing.

**Acceptance criteria:**

- New test passes; S0-prod §4 re-check (`git cat-file -e` on baseline SHAs)
  shows resolution after the S1 mechanism.

---

## Ticket S5 — Frontend payload sanity test (cause 5, fallback insurance)

**Labels:** `test`, `frontend`, `optional`
**Depends on:** nothing. **Blocks:** nothing.

**Context:** cause 5 is ruled out by current evidence (screenshot shows a
server-side empty payload faithfully rendered). This ticket is insurance only.

**Scope:** new
`frontend/src/components/tasks/TaskReviewPage.payload.integration.test.jsx`
per `GUIDE-cause5-frontend-scoping.md` — prove the UI renders files whenever
the payload has them. No production frontend change unless S0-prod ever shows
a populated payload with a blank UI.

**Acceptance criteria:**

- New test passes. Discriminator for future reports: `files: []` → server
  causes 1/2/4; `files: [...]` → cause 5.
