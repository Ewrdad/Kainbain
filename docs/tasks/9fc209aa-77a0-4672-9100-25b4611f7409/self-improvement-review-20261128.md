# Self-improvement review — ticket 9fc209aa (antigravity integration)

Date: 2026-11-28. Author: retrospective stage (docs-only).
Case-study ticket: `9fc209aa-77a0-4672-9100-25b4611f7409` ("double check our
antigravity integration"), merged to main as `aac857cd`.
Task docs: `docs/tasks/9fc209aa-77a0-4672-9100-25b4611f7409/`.

## TL;DR

The ticket succeeded (review PASS, merged), but CI never went green on HEAD:
4 recorded `automated-tests` failures, 3 of them environmental/flaky, plus one
real spec-drift failure and one out-of-scope flake fix done inside the ticket.
Three structural findings below qualify as follow-on tickets. **No tickets were
created: the KainBain API at `http://localhost:3100` refused connections, so
live id resolution, live dedupe, and creation were impossible.** Ticket drafts
with exact creation commands are in §4; a human must verify targets and run
them when the API is up.

## 1. Ticket history (what happened)

1. Survey (`SURVEY.md`): helper must start AND do real work; spawn-but-idle
   must fail loudly; check AND fix against latest stable.
2. Plan (`IMPLEMENTATION_PLAN.md`): Phase 0 live probes → Phase 1 seams →
   Phase 2 flips → Phase 3 conformance script → Phase 4 E2E proof.
3. Findings (`phase0-findings.md`, `version-matrix.md`): live agy 1.5.18 ==
   latest stable; wire shape nests framing fields (F1, the spawned-but-idle
   root cause); `--effort` grew `xhigh|max` (F2); Runner never failed stages
   on harness `run_error` (F4, the silent pass); empty SUCCESS passed (F5).
4. Fix + proof: nested-tolerant parser, `run_error` latch → failed/
   infrastructure, `AGY_EMPTY_RUN`, `scripts/agy-conformance.mjs` (12/12),
   live E2E positive (real file written by agy) and negative (honest FAIL).
5. Review (`review-20261127.md`): PASS with observations; merged (`aac857cd`).

## 2. Where agents struggled or failed (friction log)

| # | Friction | Cost | Class |
|---|----------|------|-------|
| 1 | `automated-tests-failure-20261126-222720.md` + `-231038.md`: api unit suites burned ~285s each, then failed on `Disk quota exceeded` (git template copy to `/tmp/...`, git lock write) / `Unknown system error -122` — pure environment, zero signal about the change | 2 full CI cycles + retries; same signature already hit task `e597e05b` on 11-12 and `docs/tasks/local-gate-runs` | flake/infra, recurring |
| 2 | `automated-tests-failure-20261126-213752.md`: canary FAIL after 951s — the harness added `xhigh`/`max` levels but `canary-e2e/tests/reasoning-levels-browser.spec.js` hand-declares the same arrays, so canary failed until the spec was hand-edited to match | 16-min canary + manual spec sync on every level-set change | structural duplication |
| 3 | Same canary run: `task-inspector` browser closed mid-test (resource exhaustion) — single-occurrence flake, correctly ignored by review | noise, one retry | flake, one-off |
| 4 | `automated-tests-failure-20261126-215200.md`: frontend `ProjectSettings.deepLink` flake (async navigation asserted without `waitFor`); the agent fixed it inside this ticket — correct fix, but out of scope (review flagged as scope creep) | review noise; fix-and-task coupling | process |
| 5 | Full CI never green on HEAD; review had to hand-account every red branch (real failure vs flake vs environmental) across 4 reports | slow, error-prone sign-off | process (partly fixed by tickets 1–2) |
| 6 | Live E2E probe scripts (`/tmp/agy-e2e-*.mjs`, `/tmp/agy-review-probe.mjs`) were never preserved — only their `.md` summaries survive | future agents must rewrite equivalent probes | process, low value (conformance script now covers it) |

## 3. Dedupe log (live API unreachable — local proxies used)

- `curl http://localhost:3100/projects` → connection refused; `ss -ltn` shows
  nothing on :3100. No live open-task check was possible.
- `git log --grep` for disk/quota/conformance/cleanup: no prior fix for any
  of the three findings (only this ticket's own cleanup commit).
- `grep -rl "Disk quota"` in `docs/tasks/`: hits are failure records in other
  tasks (`e597e05b`, `local-gate-runs`, `683f0bfd` raw JSON), not improvement
  tickets — confirms recurrence, no owner.
- `grep -rl "reasoning-levels-browser|reasoningLevels"` in `docs/tasks/`:
  hits are passing-test lines inside other tasks' canary logs, not tickets.
- `agy-conformance` referenced only by this task's docs + the agy README —
  no scheduling work exists; `.github/workflows/` holds only
  `runner-release.yml`.
- Existing adjacent mechanisms (tickets build on them, not duplicate them):
  `pruneStaleTestDirectories` in `scripts/run-tests.mjs:87` (only prunes
  `/tmp` prefixes, no detection/guidance), `reapOrphanedWorktrees` in
  `api/work/taskWorkspace.js:231`, harness `reasoningLevels` in
  `api/agent/harnessRegistry.js` + per-harness files.

## 4. Follow-on tickets (DRAFTS — NOT CREATED, API was down)

Targets below come from stage config and are **unverified**: project
`0fd41821-d8a5-4e49-bc2e-28ce8c739a0a`, workflow `wf-default`, stage `1`,
base `http://localhost:3100`. Before creating: resolve ids live, re-dedupe
against open tasks, and confirm stage `1` is not the currently executing
stage (recursion guard). Each draft stands alone; each cites the case study.

### Draft 1 — Fail fast with guidance when disk quota breaks the test gate

- Title: `Fail fast with guidance when disk quota breaks the test gate`
- `idempotencyKey`: `ae69dbc9e0b82970f54e4876ca1c8bcf`
- Goal: `The repo's test gate (scripts/run-tests.mjs) has no disk-space or
  disk-quota preflight. When a runner host is out of quota, every suite burns
  about five minutes and then fails deep inside unrelated tests with "Disk
  quota exceeded" (git template copies and lock writes under /tmp) or "Unknown
  system error -122", which looks like a product regression but carries zero
  signal about the change. Case study: ticket 9fc209aa-77a0-4672-9100-25b4611f7409
  lost two full CI cycles to this on 2026-11-26 (see its
  automated-tests-failure-20261126-222720.md and -231038.md: reliability,
  changelog, and docsLink tests), and the identical signature already failed
  ticket e597e05b on 2026-11-12. Work: add a preflight step at gate startup
  that probes real writability (for example a scratch git init plus a
  quota/space check over os.tmpdir() and HOME) and, on failure, exits before
  any suite starts with a message naming the cause and the remediation. Reuse
  the existing mechanisms and report what they did: pruneStaleTestDirectories
  in scripts/run-tests.mjs (currently /tmp prefixes only) and
  reapOrphanedWorktrees in api/work/taskWorkspace.js. Add a unit test that
  simulates probe failure and asserts the fast, guided exit. Do not change
  pass/fail semantics when disk is healthy.`

```sh
curl -s -X POST http://localhost:3100/tasks -H 'Content-Type: application/json' -d '{
  "projectId": "0fd41821-d8a5-4e49-bc2e-28ce8c739a0a",
  "title": "Fail fast with guidance when disk quota breaks the test gate",
  "goal": "The repo test gate (scripts/run-tests.mjs) has no disk-space or disk-quota preflight. When a runner host is out of quota, every suite burns about five minutes and then fails deep inside unrelated tests with Disk quota exceeded (git template copies and lock writes under /tmp) or Unknown system error -122, which looks like a product regression but carries zero signal about the change. Case study: ticket 9fc209aa-77a0-4672-9100-25b4611f7409 lost two full CI cycles to this on 2026-11-26 (its automated-tests-failure-20261126-222720.md and -231038.md: reliability, changelog, and docsLink tests), and the identical signature already failed ticket e597e05b on 2026-11-12. Work: add a preflight step at gate startup that probes real writability (for example a scratch git init plus a quota/space check over os.tmpdir() and HOME) and, on failure, exits before any suite starts with a message naming the cause and the remediation. Reuse the existing mechanisms and report what they did: pruneStaleTestDirectories in scripts/run-tests.mjs (currently /tmp prefixes only) and reapOrphanedWorktrees in api/work/taskWorkspace.js. Add a unit test that simulates probe failure and asserts the fast, guided exit. Do not change pass/fail semantics when disk is healthy.",
  "stageId": "1",
  "workflowId": "wf-default",
  "idempotencyKey": "ae69dbc9e0b82970f54e4876ca1c8bcf",
  "execute": false
}'
```

### Draft 2 — Derive canary reasoning-level expectations from the harness catalogue

- Title: `Derive canary reasoning-level expectations from the harness catalogue`
- `idempotencyKey`: `9e58e57a996f74d9d59f754628fa1b76`
- Goal: `Per-harness reasoning levels are defined in code (reasoningLevels in
  api/agent/harnessRegistry.js and each harness, e.g.
  api/agent/harnesses/antigravity/agyHarness.js) but re-declared by hand in
  canary-e2e/tests/reasoning-levels-browser.spec.js, which hardcodes the full
  level array per harness. Every level-set change therefore breaks the 16-minute
  canary suite until someone hand-edits the spec to match. Case study: ticket
  9fc209aa-77a0-4672-9100-25b4611f7409 added xhigh and max to the antigravity
  harness and canary failed until the spec was manually synced (see its
  automated-tests-failure-20261126-213752.md and review-20261127.md). Work: make
  the canary read expected levels from the same source the UI uses (the harness
  catalogue served via api/routes/harnesses.js) or from a fixture generated
  from the registry at test time, so a level-set change flows through with no
  spec edit. Keep the existing negative coverage (invalid level rejected,
  null-harness handling, persistence). Proof: change one harness level set in
  exactly one place and show the canary follows without touching the spec file.`

```sh
curl -s -X POST http://localhost:3100/tasks -H 'Content-Type: application/json' -d '{
  "projectId": "0fd41821-d8a5-4e49-bc2e-28ce8c739a0a",
  "title": "Derive canary reasoning-level expectations from the harness catalogue",
  "goal": "Per-harness reasoning levels are defined in code (reasoningLevels in api/agent/harnessRegistry.js and each harness, e.g. api/agent/harnesses/antigravity/agyHarness.js) but re-declared by hand in canary-e2e/tests/reasoning-levels-browser.spec.js, which hardcodes the full level array per harness. Every level-set change therefore breaks the 16-minute canary suite until someone hand-edits the spec to match. Case study: ticket 9fc209aa-77a0-4672-9100-25b4611f7409 added xhigh and max to the antigravity harness and canary failed until the spec was manually synced (see its automated-tests-failure-20261126-213752.md and review-20261127.md). Work: make the canary read expected levels from the same source the UI uses (the harness catalogue served via api/routes/harnesses.js) or from a fixture generated from the registry at test time, so a level-set change flows through with no spec edit. Keep the existing negative coverage (invalid level rejected, null-harness handling, persistence). Proof: change one harness level set in exactly one place and show the canary follows without touching the spec file.",
  "stageId": "1",
  "workflowId": "wf-default",
  "idempotencyKey": "9e58e57a996f74d9d59f754628fa1b76",
  "execute": false
}'
```

### Draft 3 — Schedule recurring live runs of the agy conformance script

- Title: `Schedule recurring live runs of the agy conformance script`
- `idempotencyKey`: `2b849342142d51789d77e8fd28de67ed`
- Goal: `scripts/agy-conformance.mjs verifies the antigravity harness against
  the real agy CLI (argv flags from buildAgyArgs, stream-json wire shape,
  models parsing, ACP handshake), but it is manual and opt-in: nothing runs it
  unless a human remembers. The flat-vs-nested wire drift it now checks went
  undetected from 2026-09-27 (when the harness README recorded the
  live-conformance gap) until ticket 9fc209aa-77a0-4672-9100-25b4611f7409
  investigated it on 2026-11-26, during which time real agy runs silently
  degraded to log lines. Work: put the script on a recurring schedule with
  visible alerting on drift — either a CI schedule on a runner that has the agy
  CLI installed and authenticated, or a KainBain recurring task, whichever fits
  current infrastructure — and document where the schedule lives, what
  credentials it needs, and who owns agy upgrades when drift is found. Out of
  scope: changing the conformance checks themselves. Proof: a scheduled run
  completes end to end and a deliberately injected drift (for example a renamed
  flag expectation) produces the alert.`

```sh
curl -s -X POST http://localhost:3100/tasks -H 'Content-Type: application/json' -d '{
  "projectId": "0fd41821-d8a5-4e49-bc2e-28ce8c739a0a",
  "title": "Schedule recurring live runs of the agy conformance script",
  "goal": "scripts/agy-conformance.mjs verifies the antigravity harness against the real agy CLI (argv flags from buildAgyArgs, stream-json wire shape, models parsing, ACP handshake), but it is manual and opt-in: nothing runs it unless a human remembers. The flat-vs-nested wire drift it now checks went undetected from 2026-09-27 (when the harness README recorded the live-conformance gap) until ticket 9fc209aa-77a0-4672-9100-25b4611f7409 investigated it on 2026-11-26, during which time real agy runs silently degraded to log lines. Work: put the script on a recurring schedule with visible alerting on drift — either a CI schedule on a runner that has the agy CLI installed and authenticated, or a KainBain recurring task, whichever fits current infrastructure — and document where the schedule lives, what credentials it needs, and who owns agy upgrades when drift is found. Out of scope: changing the conformance checks themselves. Proof: a scheduled run completes end to end and a deliberately injected drift (for example a renamed flag expectation) produces the alert.",
  "stageId": "1",
  "workflowId": "wf-default",
  "idempotencyKey": "2b849342142d51789d77e8fd28de67ed",
  "execute": false
}'
```

## 5. Deliberately not ticketed

- Frontend `deepLink` flake: already fixed correctly and merged with this
  ticket; nothing left to do. Process note: it should have been a separate
  task (review observation) — worth a sentence in contributor guidance, not a
  ticket.
- `task-inspector` resource-exhaustion flake: single occurrence, no clear
  structural fix; re-open if it recurs.
- Unpreserved `/tmp` E2E probes: low value now that the in-repo conformance
  script reproduces equivalent proof; noted for process awareness only.
- `AGY_RUN_TIMEOUT` label on contradictory SUCCESS+cancelled rows: harmless
  defensive rule, cosmetic.
- Harness-agnostic silent-pass guard: already generic — the daemon latches
  `run_error` for any harness and `runner/daemon.test.js` R9–R12 lock it in.
  No ticket needed.
