# PROD VERIFICATION RESULTS — task 278cd8c8-6d84-44df-b63d-9363b07d933f

Companion to `PROD_VERIFICATION.md` (commands) and `RESPONSE.md` §2 (decision
tree). This file records what S0-local proved and holds the per-MR table for
S0-prod once a human grants permission.

## S0-local — DONE (no permission needed; temp repos only, 2026-11-27/30)

The `GUIDE-cause1-stale-local-refs-no-fetch.md` repro was executed on this
machine (bare `origin.git` + `backend` clone + `runner` clone, all under
`mktemp -d`; nothing outside `/tmp` touched). Captured output, verbatim:

```text
--- branchExists: git rev-parse --verify refs/heads/kb/task-1
3b701041f8e742cef64a1fcf626905952153580c
--- diffFiles: git diff --name-status main...kb/task-1
(empty above = blank FILES CHANGED)
--- revCount: git rev-list --left-right --count main...kb/task-1
0	0
--- remote truth: git ls-remote origin refs/heads/kb/task-1
ce7b7a9449f599d3c13637829dc33e637daa841a	refs/heads/kb/task-1
=== after git fetch origin ===
--- git diff --name-status main...origin/kb/task-1
A	src.js
--- rev-list --left-right --count main...origin/kb/task-1
0	1
```

The peer-review stage independently re-executed the same mechanics and
reproduced it verbatim, including the screenshot's `↑0 ↓0` signature
(`STAGE_REVIEW.md` §1).

**Conclusion:** cause 1's git mechanics are proven — a create-only local
`kb/<task>` ref at the base tip yields an empty three-dot diff and `0 0`
counts while the agent commit exists only on `origin/kb/<task>`; a fetch (or
diffing `origin/<taskBranch>`) reveals it. This is the exact screenshot
signature (`files: []`, `aheadBy: 0`, `reason: null` → default "Nothing to
review yet" text). S0-local is closed; no further local work needed.

Also verified locally: `git diff --name-status main...HEAD` on this very
branch lists only `docs/tasks/278cd8c8-…` paths, confirming cause 3 fires for
docs-only MRs by design (see `WIDE_NET_ANALYSIS.md` cause 3).

## S0-prod — PENDING HUMAN PERMISSION (not run)

> Do not run without explicit human approval. Read-only commands only, from
> `PROD_VERIFICATION.md` §§1–4,6. Never `git fetch` in the prod checkout,
> never create tasks/dispatch stages/approve/merge as part of S0-prod.

When permitted, sample 2–3 blank-review MRs (ideally across projects, per
survey q9 "Multiple projects", and including one docs-only MR and — if any
pipeline has a custom destination — one custom-base MR), and fill in:

| # | PID / TID | Review payload (`files` len, `aheadBy`/`behindBy`, `reason`, `filteredTaskFilesCount`, `preserved`/`preserveNote`, header `branch → base`) | Local `refs/heads/kb/…` vs `ls-remote origin` (equal / diverged + SHAs) | Effective base (`task.baseBranch` / workflow `baseBranch` / default) + local-vs-remote base | Baseline SHAs resolve? (`git cat-file -e`) | Runner-executed? (`deferred: "runner-dispatch"` / Runner worktree) | §2b verdict (cause 1 / 2a / 2b / 3 / 4 / 5) |
|---|---|---|---|---|---|---|---|
| 1 | / | | | | | | |
| 2 | / | | | | | | |
| 3 | / | | | | | | |

**Expected (per current evidence):** cause 1 on runner-executed code MRs;
cause 3 on docs-only MRs; cause 2a/2b only if a sampled pipeline has a custom
destination or an absorbed head; cause 4 only on opted-in post-merge MRs;
cause 5 only if a payload shows `files: [...]` with a blank UI.

**Rollout gate:** S1/S2 may be coded before S0-prod, but prod rollout waits
for this table — it sizes the blast radius and confirms Track A vs B priority
for S1 (if any sampled MR shows constraints against fetch, S1 Track B leads).
