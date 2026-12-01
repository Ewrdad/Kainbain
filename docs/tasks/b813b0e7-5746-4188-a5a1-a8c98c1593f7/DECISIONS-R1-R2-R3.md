# Decision notes — Track A spikes R1/R2/R3

Task: `b813b0e7-5746-4188-a5a1-a8c98c1593f7`
Date: 2026-12-01

## R1. Fetch-command semantics (verified empirically in /tmp scratch repos)

Topology: bare `origin` + `backend` clone (local `kb/task-1` at base) +
`runner` clone that pushed one commit to `origin/kb/task-1`.

| Candidate | Default refspec | Narrowed `remote.origin.fetch` | Verdict |
|---|---|---|---|
| (a) `git fetch origin` | Updates `origin/kb/task-1` | Skips the task branch | Works but fetches everything |
| (b) `git fetch origin <branch>` | Updates tracking ref (opportunistic) | FETCH_HEAD only — tracking ref stays stale | Rejected: config-dependent |
| (c) `git fetch origin refs/heads/<b>:refs/remotes/origin/<b>` | Updates tracking ref | Updates tracking ref | **Chosen**: always correct, one ref |

Chosen command: (c), explicit refspec, no `--prune` (deleting tracking
refs is beyond the minimal read-freshness exception). Timeout 15 s:
review is a user-facing GET, so a wedged fetch must fail fast into the
local fallback. `api/git/exec.js` `git()` honours `timeout` (SIGKILL +
GitError, covered by the `fetchBranchBestEffort` timeout unit test).

Local `refs/heads/*` and the worktree were verified untouched after the
fetch (`for-each-ref` + `status --porcelain` before/after in the
`staleRefs` integration test).

## R2. Head-selection semantics

Downstream primitives take opaque ref strings (`base...head`,
`base..head`), so `origin/kb/<id>` flows through `diffFiles` /
`diffFilePatch` / `diffCommitList` / `revCount` with no signature change
(proven by the integration tests, including the diverged three-dot case).

Win rule (survey q4): tracking wins iff it resolves AND `remoteAhead >
0`, where `remoteAhead = rev-list --count local..tracking`. Truth table
(`resolveReviewHead`, locked by `api/reviewAssembly.head.test.js`):

| Local ref | Tracking ref | Counts | Chosen head |
|---|---|---|---|
| present | missing | — | local |
| present | present, equal tips | 0 / 0 | local |
| present | present | remoteAhead = 0, localAhead > 0 | local |
| present | present | remoteAhead > 0 (ahead or diverged) | `origin/<branch>` |
| missing | present | — | `origin/<branch>` |
| missing | missing | — | null (missing-branch empty state) |
| any | probe failure | — | local if known, else null (fail closed) |

Local-missing-but-tracking-present renders from the tracking ref (same
one-line fallback, directly serves "Files Changed shows Runner-pushed
commits"). `syncBranchWithUpstream` is deliberately NOT used: it runs
`mergeBranch` when the branch is checked out, mutating the shared tree.

## R3. Seam + contract

Seam is inside `buildTaskReview`: best-effort fetch right after the
`hasCommits` gate (so the head probe sees fresh tracking refs), head
selection via `resolveReviewHead`, then the existing `headSha` /
`loadDiffSection` block fed with the chosen head ref. `headSha` follows
the displayed head, so comment anchors key off the commits shown.
`branch` stays the local task-branch name. D2 snapshot block and the
preserved-diff path are untouched; `live` simply carries the
remote-aware head.

Contract amendment (in the `reviewAssembly` module header):
"never checks out or mutates refs to compute a diff — except one
deliberate, minimal exception: a best-effort fetch that refreshes only
`refs/remotes/*`".
