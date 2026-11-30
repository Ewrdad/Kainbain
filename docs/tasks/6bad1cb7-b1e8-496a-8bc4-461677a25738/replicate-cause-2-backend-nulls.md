# Cause 2 — Backend global-identity resolution returns nulls

**Replicable:** yes, fully local via stubbed stores. Live confirmation needs a
read-only prod query — flagged below, do NOT run without explicit permission.

## What it is

`buildRunnerAssignmentSummary` (`api/flow/runnerAssignmentSummary.js`) is
best-effort: every lookup is try/catch, and when the holding project/task can't
be read (project not loaded/registered/hidden, backend restarted before the
project was prepared, unreadable task store) or the stage isn't found via
`resolveStagesForTask` (`api/flow/stageResolution.js:24-34`), the summary keeps
`taskTitle`/`stageName` as null — or falls back to the raw reported stage id
(`runnerAssignmentSummary.js:88-95`). Downstream, even the identity-aware
surfaces degrade: `resolveAssignmentTask` → null → "Task details unavailable",
`resolveAssignmentStageName` → `String(stageId)`.

Note: this cause alone cannot produce the *screenshot* (the Now Playing bar
ignores these fields anyway — see Cause 1). It explains raw ids on the
surfaces that DO read them (observability dashboard `PerRunnerTasksWidget`,
mobile monitor).

## Repro steps (unit level, ~5 minutes)

Call `buildRunnerAssignmentSummary` with stub stores simulating each miss:

```js
import { buildRunnerAssignmentSummary } from './api/flow/runnerAssignmentSummary.js';

const hold = { projectId: 'proj-other', taskId: 'task-1' };

// Case A: holding project not loaded
console.log(buildRunnerAssignmentSummary({
  hold, stageId: '3',
  projectStore: { getProject: () => null },
  taskStore: { getTask: () => null },
}));
// => taskTitle: null, stageName: '3' (raw-id fallback)

// Case B: project loaded, task unreadable
console.log(buildRunnerAssignmentSummary({
  hold, stageId: '3',
  projectStore: { getProject: () => ({ name: 'Other', stages: [] }) },
  taskStore: { getTask: () => { throw new Error('unreadable'); } },
}));
// => taskTitle: null, stageName: '3'

// Case C: task on a non-default pipe whose stages aren't where lookup expects
console.log(buildRunnerAssignmentSummary({
  hold, stageId: '3',
  projectStore: { getProject: () => ({ name: 'Other', stages: [{ id: '1', name: 'Queued' }] }) },
  taskStore: { getTask: () => ({ id: 'task-1', title: 'Fix login', workflowId: 'wf-b', currentStageId: '3' }) },
}));
// => taskTitle: 'Fix login', stageName: '3' (stage id '3' not in project.stages)
```

Confirm: `taskTitle` null in A/B, `stageName` equal to the raw `'3'` in all
three. Then feed such a summary into the widget resolvers to show the UI
degradation:

```js
import { resolveAssignmentTask, resolveAssignmentStageName }
  from './frontend/src/components/observability/widgets/PerRunnerTasksWidget.jsx';

const bare = { taskId: 'task-1', stageId: '3', taskTitle: null, taskGoal: null, stageName: null };
console.log(resolveAssignmentTask(bare, null));      // null → "details unavailable"
console.log(resolveAssignmentStageName(bare, []));   // '3' (raw id)
```

## TDD test sketches

```js
// Backend: summary degrades honestly (documents current contract)
test('summary nulls identity when the holding project is not loaded', () => {
  const s = buildRunnerAssignmentSummary({
    hold: { projectId: 'p', taskId: 't' }, stageId: '3',
    projectStore: { getProject: () => null },
    taskStore: { getTask: () => null },
  });
  expect(s.taskTitle).toBeNull();
  expect(s.stageName).toBe('3'); // raw-id fallback, per :88-95
});

// Widget: null identity renders the honest fallback, never crashes
test('widget resolvers degrade on null global identity', () => {
  const a = { taskId: 't', stageId: '3', taskTitle: null, taskGoal: null, stageName: null };
  expect(resolveAssignmentTask(a, null)).toBeNull();
  expect(resolveAssignmentStageName(a, [])).toBe('3');
});
```

These tests PASS on current `main` — they pin the degradation contract, so a
fix for the *trigger* (e.g. ensuring projects are prepared before holds are
summarized) can be verified against them.

## Live confirmation (FLAGGED — explicit user permission required)

To check whether Cause 2 was active when the screenshot was taken:

```bash
curl -s "$KB_API_BASE/runners/monitor" | jq '.liveAssignments[] | {runnerId, taskId, taskTitle, stageId, stageName}'
```

If the affected hold shows `"taskTitle": null`, Cause 2 was active (at least
for the widget surfaces). **Do not run this against prod, restart services, or
re-prepare projects without explicit user permission.** Restarting the backend
to "reproduce the unloaded window" mutates live state — describe-only unless
the user approves.

## Pass/fail criteria

- REPRODUCED: stub-store cases yield null `taskTitle` / raw-id `stageName`, and
  the widget resolvers degrade exactly as shown.
- NOT the screenshot's cause if the live payload carries non-null titles (then
  it's Cause 1 for the bar).
