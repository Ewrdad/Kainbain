# Cause 1 — Now Playing bar ignores the assignment's global identity

**Replicable:** yes, fully local. No agents, no prod, no backend needed.

## What it is

`resolveRunnerBoxes` (`frontend/src/components/layout/NowPlayingBar.jsx:100-176`)
builds each runner box's `taskName`/`stageName` only from the view-scoped
`tasks` (active project) and `stages` (active workflow) lists. It never reads
`assignment.taskTitle` / `assignment.stageName`, even though
`GET /runners/monitor` already sends them. So a task on another project/pipe
(`task === null`) renders as `taskId.slice(0, 8)` + `String(stageId)` — exactly
the `278cd8c8` / `3` in the screenshot.

## Repro steps (unit level, ~2 minutes)

1. Call `resolveRunnerBoxes` with an assignment that **carries** global
   identity but whose task/stage are **absent** from the view lists:

```js
import { resolveRunnerBoxes } from './NowPlayingBar.jsx';

const boxes = resolveRunnerBoxes({
  assignments: [{
    runnerId: 'local-alpha',
    projectId: 'other-project',
    taskId: '278cd8c8-6d84-44df-b63d-9363b07d933f',
    stageId: '3',
    taskTitle: 'Fix login redirect',
    stageName: 'In Progress',
  }],
  tasks: [],   // viewer looks at a different project: task not in list
  stages: [],  // viewer looks at a different pipe: stage not in list
  runners: [{ runnerId: 'local-alpha', status: 'active' }],
});

console.log(boxes[0].taskName);  // BUG: '278cd8c8', want 'Fix login redirect'
console.log(boxes[0].stageName); // BUG: '3', want 'In Progress'
```

2. Confirm both lines print the raw ids. That is the bug, isolated: the data
   is on the object, the resolver ignores it.

## TDD failing test (drop into `NowPlayingBar.test.jsx` style suite)

```js
test('cross-pipeline assignment renders global taskTitle/stageName when absent from view lists', () => {
  const boxes = resolveRunnerBoxes({
    assignments: [{
      runnerId: 'local-alpha',
      projectId: 'proj-other',
      taskId: '278cd8c8-6d84-44df-b63d-9363b07d933f',
      stageId: '3',
      taskTitle: 'Fix login redirect',
      stageName: 'In Progress',
    }],
    tasks: [],
    stages: [{ id: '1', name: 'Queued' }], // viewer's pipe: no stage '3'
    runners: [{ runnerId: 'local-alpha', status: 'active' }],
  });
  expect(boxes).toHaveLength(1);
  expect(boxes[0].taskName).toBe('Fix login redirect');
  expect(boxes[0].stageName).toBe('In Progress');
});
```

Run: `cd frontend && npx vitest run src/components/layout/NowPlayingBar.test.jsx`.
On current `main` this FAILS (`'278cd8c8'` / `'3'`); it PASSES once the
resolver prefers the assignment's global identity as fallback.

## Component-level check (optional, still local)

Render `<NowPlayingBar />` with the existing `renderWithKainBain` context
override used in `NowPlayingBar.test.jsx`: `tasks: []`, `stages` without id
`'3'`, `runnerAssignments: [<assignment above>]`, one active runner. Assert the
box test-id contains `Fix login redirect` / `In Progress` instead of
`278cd8c8` / `3`. Same expectation, one level higher.

## Pass/fail criteria

- REPRODUCED: unit call prints `278cd8c8` + `3` despite `taskTitle`/`stageName`
  being present on the assignment.
- FIXED: the TDD test above passes and no existing `NowPlayingBar.test.jsx`
  test regresses.
