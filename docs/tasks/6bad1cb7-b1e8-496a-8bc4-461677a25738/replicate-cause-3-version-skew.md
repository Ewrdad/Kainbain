# Cause 3 — Version skew: backend older than the identity fields

**Replicable on current code:** NO — not as a code defect. The fields exist on
current `main` (added in commit `e8b5874a`, 2026-11-07). What IS replicable
locally is *simulating* an old backend to prove the UI's fallback behavior.
Confirming skew happened in the screenshot needs live build/payload evidence —
flagged, do NOT touch prod without explicit permission.

## What it is

`/runners/monitor` gained `taskTitle`/`stageName`/... in `e8b5874a`
("additive; older UI ignores unknown keys", `api/flow/runnerRoutes.js:668-671`).
The converse — an older backend serving a newer frontend — yields assignments
with ids only. The widget anticipates this ("honest 'details unavailable' state
on old backends", `PerRunnerTasksWidget.jsx:111-113`). Rollouts converge slowly
(Rollout survey `docs/tasks/683f0bfd-.../SURVEY.md` q3), so skew windows of
hours are plausible.

Reminder: skew alone cannot explain the *screenshot* (the Now Playing bar
ignores the fields regardless — Cause 1). It explains fleet-wide raw ids on
the identity-aware surfaces right after a UI release.

## Local simulation (safe — no prod, no agents)

Strip the identity keys from a monitor payload and feed it to the widget
resolvers — this is exactly what an old backend sends:

```js
import { resolveAssignmentTask, resolveAssignmentStageName }
  from './frontend/src/components/observability/widgets/PerRunnerTasksWidget.jsx';

// Simulated pre-e8b5874a assignment: ids only, no identity keys at all
const oldBackend = { runnerId: 'local-alpha', taskId: '278cd8c8-6d84-44df-b63d-9363b07d933f', stageId: '3' };

console.log(resolveAssignmentTask(oldBackend, null));    // null → "details unavailable"
console.log(resolveAssignmentStageName(oldBackend, [])); // '3' (raw id)
```

TDD pin test (PASSES on current `main` — it locks the graceful-degradation
contract, not a bug):

```js
test('widget degrades gracefully on pre-identity (old backend) assignments', () => {
  const a = { runnerId: 'r', taskId: 't1', stageId: 'build' };
  expect(resolveAssignmentTask(a, null)).toBeNull();
  expect(resolveAssignmentStageName(a, [])).toBe('build');
});
```

Run: `cd frontend && npx vitest run src/components/observability/widgets/PerRunnerTasksWidget.test.jsx`
(adjust filename to the actual widget test file if different).

## Live confirmation (FLAGGED — explicit user permission required)

Either check answers it; both are reads, but against live systems, so ask first:

```bash
# 1. What build is live? (compare deploy commit against e8b5874a)
cat <deploy-dir>/build.json              # { buildNumber, deployedAt, commit }
# Docker: GET /deploy/status instead (see kainbain-task-analysis skill)

# 2. Does the live payload carry the keys at all?
curl -s "$KB_API_BASE/runners/monitor" | jq '.liveAssignments[0] | keys'
```

- Keys include `taskTitle`/`stageName` → skew was NOT active; look at Causes
  1/2 instead.
- Keys absent → skew WAS active: the backend predates `e8b5874a`.

**Do not deploy, roll back, restart, or pin builds to reproduce this.** Version
skew is an environmental state, not something to recreate by downgrading any
environment without the user's explicit approval.

## Pass/fail criteria

- SIMULATED: stripped payload degrades to null task + raw stage id (proves the
  fallback path, not the historical cause).
- CONFIRMED as historical cause only via live build number / payload keys
  showing a pre-`e8b5874a` backend at screenshot time.
- RULED OUT if the live payload carries the keys (then it's Cause 1/2).
