# RESPONSE — "UI hides human-readable names on a different project/pipe"

Task: `6bad1cb7-b1e8-496a-8bc4-461677a25738`
Sources: [WIDE_NET_ANALYSIS.md](./WIDE_NET_ANALYSIS.md) and the five
[replication guides](./REPLICATION_GUIDES.md) (`replicate-cause-1..5`).
Screenshot: `assets/image.png` — Now Playing bar runner box shows `278cd8c8` + `3`
instead of task title + stage name.
Bug expectation: boxes/cards show human-readable task and stage names even when the
runner works on a task in another project or pipe.

## Triage verdict (which causes are worth tackling)

| Cause | Verdict | Why |
| --- | --- | --- |
| 1 — bar ignores `taskTitle`/`stageName` | **Fix now (primary)** | Proven by code alone: `resolveRunnerBoxes` (`frontend/src/components/layout/NowPlayingBar.jsx:132-176`) never reads the assignment's global identity, and commit `e8b5874a` wired every observability surface except the bar. Matches the screenshot exactly. |
| 4 — stage-id namespace miss/collision | **Fix now (with Cause 1)** | Same lines as Cause 1 for the miss half; plus a real wrong-name hazard in `resolveAssignmentStageName` (`PerRunnerTasksWidget.jsx:153-165`), which prefers the viewer's stage list over the assignment's own `stageName`. |
| 5 — bar has no hydration path | **Fix, lower priority** | Real gap (bar never calls `api.getTask`, unlike the widget), but redundant once Cause 1 is fixed for current backends — it only helps old/null payloads. Do after Cause 1. |
| 2 — backend resolves nulls | **Fix trigger, narrow scope** | Real but edge-case (unloaded/hidden project, unreadable task store, wrong stage list). Cannot explain the screenshot by itself. Worth a hardening task on `api/flow/runnerAssignmentSummary.js`. |
| 3 — version skew | **No code; ops runbook only** | Environmental, not a code defect on current `main`. Needs one read-only live check to rule in/out, then close. |

I verified the key claims against the repo: the bar's `stageNameFor`/`taskNameFor`
do fall back to `String(id)` / `taskId.slice(0, 8)` with no reference to
`a.taskTitle`/`a.stageName`; the widget resolvers and `buildRunnerAssignmentSummary`
match the analysis (best-effort nulls, raw-id stage fallback).

## Recommended order

```
S0 (triage read, first, ~10 min)
 ├─ S1 (bar reads global identity) ─┐─ S2 (cross-pipe stage precedence) ─ S3 (bar hydration)
 └─ S4 (backend null-hardening, fully parallel with S1/S2/S3)
```

- **S0 first**: one read-only check decides whether Causes 2/3 were live at all.
- **S1** is the screenshot fix and has no dependencies — start immediately.
- **S4** touches only backend files — fully parallel with everything.
- **S2** edits the same resolver lines as S1 — run **after S1** (or same agent, second commit).
- **S3** edits the same component file as S1 (different region) — run **after S1** to avoid merge conflicts.

## S0 — Triage: read the live monitor payload (no code, do first)

**Goal:** decide whether Causes 2/3 were active, so S2–S4 are scoped correctly.
**Do NOT deploy, restart, or downgrade anything. Reads only, and ask the user before
touching prod.**

1. `curl -s "$KB_API_BASE/runners/monitor" | jq '.liveAssignments[] | {runnerId, taskId, taskTitle, stageId, stageName}'`
2. Check the live build: `cat <deploy-dir>/build.json` (or `GET /deploy/status` on Docker) and compare the commit against `e8b5874a` (2026-11-07).

**Interpretation:**

- Keys present + non-null titles → Causes 2/3 ruled out; the screenshot is Causes 1/4/5 only.
- `taskTitle: null` → Cause 2 was active (matters for widget surfaces; still fix S1 for the bar).
- Keys absent entirely → Cause 3 (old backend) was active; fix = deploy, not code.

**Confirm:** paste the redacted payload snippet + build commit into the task thread.
**Parallel:** independent of all code work; S1 can start without waiting for it.

## S1 — Now Playing bar reads the assignment's global identity (THE screenshot fix)

**Cause:** 1 (+ miss half of 4).
**Files:** `frontend/src/components/layout/NowPlayingBar.jsx` (`resolveRunnerBoxes`,
`stageNameFor` ~:132-141, `taskNameFor` ~:143-146), `NowPlayingBar.test.jsx`.
**Reference implementation:** `resolveAssignmentTask` / `resolveAssignmentStageName`
in `frontend/src/components/observability/widgets/PerRunnerTasksWidget.jsx:117-163`.

**Change (minimal, mirrors the widget's current precedence):**

- `taskNameFor`: after the local-task title lookup, fall back to
  `assignment.taskTitle` / `assignment.taskGoal` (first line, trimmed) before
  `taskId.slice(0, 8)`.
- `stageNameFor`: after the viewer-list lookup, fall back to the assignment's
  `stageName` (trimmed, non-empty) before `String(id)`.
- Pass the assignment into both helpers (today `stageNameFor` only gets
  `(stageId, task)` and `taskNameFor` only `(task, taskId)`).
- Keep every existing fallback: local view data still wins; idle boxes, `'…'`,
  and the 8-char id are last resorts, never removed.

**Must not do:** hydration/fetching (that's S3), precedence flipping (that's S2),
backend changes (S4).

**Confirm the bug / the fix:**

- TDD test from [replicate-cause-1](./replicate-cause-1-nowplaying-bar.md) (≈2 min,
  fully local, no agents/prod): `resolveRunnerBoxes` with an assignment carrying
  `taskTitle: 'Fix login redirect'`, `stageName: 'In Progress'` but `tasks: []`
  and `stages` without id `'3'` must render the readable names, not `278cd8c8`/`3`.
  It FAILS on current `main` and PASSES after this fix.
- Run: `cd frontend && npx vitest run src/components/layout/NowPlayingBar.test.jsx` —
  new test passes, zero existing tests regress.

**Parallel:** starts immediately; no dependencies. S2/S3 wait on this (same file).

## S2 — Cross-pipe stage names prefer the assignment's own stage (collision fix)

**Cause:** 4 (collision half).
**Files:** `PerRunnerTasksWidget.jsx` (`resolveAssignmentStageName` :153-165) and the
`stageNameFor` helper changed in S1; both suites' test files.
**Depends on:** S1 (same bar lines; implement after S1 lands).

**Problem:** both resolvers check the **viewer's** stage list first. When two pipes
reuse a stage id (e.g. id `'3'` = "In Progress" here, "Deploy" there), a runner on
the other pipe shows the **viewer's** name: readable but wrong.

**Change:**

- When the assignment names a different pipeline than the view (assignment
  `projectId`/`workflowId` differs from the viewed project/workflow — thread the
  viewed ids into the resolvers, falling back to "differs" when unknown), prefer
  the assignment's non-empty `stageName` over the viewer-list hit.
- Same-pipeline assignments keep today's behavior (viewer list first — it is
  fresher and carries renames).
- Document the rule in both helpers' MARK comments.

**Confirm the bug / the fix:**

- Repro from [replicate-cause-4](./replicate-cause-4-stage-id-collision.md):
  `resolveAssignmentStageName({ stageId: '3', stageName: 'Deploy' }, [{ id: '3', name: 'In Progress' }])`
  returns `'In Progress'` today (wrong pipe's name); after the fix with a
  cross-pipe assignment it returns `'Deploy'`.
- New tests: cross-pipe collision → global name; same-pipe → viewer name;
  missing global → viewer name (no regression); missing both → raw id.
- Optional read-only check (ask before prod): `GET /workflows?projectId=...` to
  confirm real pipes reuse numeric ids — establishes the hazard is live, not theoretical.

**Parallel:** blocked on S1 (same lines in the bar). Independent of S3/S4.

## S3 — Bar hydrates cross-project task titles (old/null payload safety net)

**Cause:** 5.
**Files:** `frontend/src/components/layout/NowPlayingBar.jsx` (component/hook level,
not the pure resolver), `frontend/src/services/api.js` (`api.getTask`), bar test file.
**Depends on:** S1 lands first (same file; this touches the component + hook region
while S1 touches `resolveRunnerBoxes` ~:100-176 — safe to do right after, risky in parallel).

**Change (copy the widget's proven pattern):**

- One-shot hydration: for assignments whose task is absent from view `tasks` and
  whose `taskTitle`/`taskGoal` are empty, call `api.getTask(projectId, taskId)` once
  per missing task (deduplicated via a `hydrateRequestedRef`-style set, cf.
  `PerRunnerTasksWidget.jsx:241-316`).
- Render the hydrated title when it arrives; keep the 8-char id until then
  (never blank, never a spinner in the box).
- Scope note: hydration covers the **task** name only; the stage name is already
  covered by S1/S2 — do not fetch workflows here.

**Confirm the bug / the fix:**

- Component test from [replicate-cause-5](./replicate-cause-5-no-hydration.md)
  (fully local, mocked `api.getTask`): render the bar with a cross-project
  assignment lacking `taskTitle`; assert `api.getTask` is called once with
  `(projectId, taskId)` and the box upgrades from `278cd8c8` to the title.
  FAILS today (never called), PASSES after.
- Contrast check: the same assignment through `PerRunnerTasksWidget` hydrates
  today — use it as the reference behavior.

**Parallel:** after S1 only (file-conflict avoidance). Independent of S2/S4 otherwise.

## S4 — Backend: shrink the null window in assignment summaries

**Cause:** 2.
**Files:** `api/flow/runnerAssignmentSummary.js`, `api/flow/stageResolution.js`,
`api/flow/runnerRoutes.js:642-694`, backend tests.
**Depends on:** nothing — fully parallel with S1/S2/S3.

**Change (investigate-then-harden, narrow scope):**

1. Pin the contract first: add the unit tests from
   [replicate-cause-2](./replicate-cause-2-backend-nulls.md) (stub stores for
   unloaded project / unreadable task / stage-list miss). They PASS today and lock
   the honest-degradation behavior (nulls + raw-id stage fallback) so hardening
   can't silently change it.
2. Then shrink the triggers, smallest fix that covers the triaged evidence:
   - Ensure holds are summarized against prepared projects (or re-attempt once
     after prepare) instead of yielding nulls during the post-restart window.
   - Check `resolveStagesForTask` resolves the **task's own workflow** stages for
     non-default pipes (case C in the guide) — fix the lookup if it reads the
     wrong list.
3. Keep best-effort semantics: never throw from the summary path; nulls stay the
   honest fallback, and the frontend (S1–S3) owns rendering them.

**Confirm the bug / the fix:**

- Unit level (fully local): stub-store cases from the guide yield null `taskTitle` /
  raw-id `stageName` before, resolved names after.
- Live (only with explicit permission, read-only):
  `curl -s "$KB_API_BASE/runners/monitor" | jq '.liveAssignments[] | {runnerId, taskId, taskTitle, stageId, stageName}'` —
  affected holds show titles instead of nulls.
- Widget-level: feed a hardened summary into `resolveAssignmentTask` /
  `resolveAssignmentStageName` and assert names instead of "details unavailable" / raw id.

**Parallel:** fully parallel — no shared files with S1/S2/S3.

## What "done" looks like

- Viewing any project/pipe, every busy runner box (Now Playing bar) and card
  (dashboard/mobile) shows the held task's real title and stage name.
- Same-pipeline views are pixel-identical to today (local data still wins).
- Old backends and unresolvable holds degrade honestly (short id / "details
  unavailable"), never crash, never show the wrong pipe's stage name.
- Each solution ships its TDD/pin tests; full frontend + backend suites green.
