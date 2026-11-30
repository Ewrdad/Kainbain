# Cause 5 — The bar has no cross-project hydration path

**Replicable:** yes, fully local (component test with mocked `api.getTask`).
No agents, no prod needed.

## What it is

Overlaps Cause 1 (same function, same lines) but names the data-availability
half: the bar's only task objects come from the active project
(`fetchTasks(projectId)`, `KainBainContext.jsx:176,269`;
`GET /tasks?projectId=` is project-scoped, `api/work/taskWorkRoutes.js:161+`).
`PerRunnerTasksWidget` added one-shot hydration for exactly this —
`api.getTask(projectId, taskId)` once per missing cross-pipeline task
(`PerRunnerTasksWidget.jsx:240-287`) — but `NowPlayingBar` /
`resolveRunnerBoxes` has no equivalent, so `taskById.get(...)` is null for any
other-pipeline task and `taskNameFor` degrades to the 8-char id. Only explains
the task name, not the stage name.

## Repro steps (component level, ~10 minutes)

Render `<NowPlayingBar />` with a cross-project assignment and spy on
`api.getTask` (the suite already mocks `services/api` — see the `vi.mock`
seam noted in `frontend/src/services/api.js` comments):

```js
import { renderWithKainBain } from './test-utils'; // suite's existing helper
import { api } from 'services/api';

test('bar hydrates cross-project task titles (currently missing)', async () => {
  vi.mocked(api.getTask).mockResolvedValue({
    id: '278cd8c8-6d84-44df-b63d-9363b07d933f',
    title: 'Fix login redirect',
  });

  renderWithKainBain(<NowPlayingBar />, {
    tasks: [],   // active project has no such task
    stages: [],
    runners: [{ runnerId: 'local-alpha', status: 'active' }],
    runnerAssignments: [{
      runnerId: 'local-alpha',
      projectId: 'proj-other',               // different project
      taskId: '278cd8c8-6d84-44df-b63d-9363b07d933f',
      stageId: '3',
      // NOTE: no taskTitle — hydration is the only source (cf. Cause 1,
      // where the field is present but ignored)
    }],
  });

  await waitFor(() =>
    expect(api.getTask).toHaveBeenCalledWith(
      'proj-other', '278cd8c8-6d84-44df-b63d-9363b07d933f'),
  );
});
```

On current `main` this FAILS — `api.getTask` is never called by the bar, so
the box shows `278cd8c8`. Contrast test: run the same assignment through
`PerRunnerTasksWidget` and assert `api.getTask` IS called once and the card
shows `Fix login redirect` — that passes today and is the reference behavior.

Also verify the endpoint accepts any project (backend contract that makes
hydration possible): `GET /tasks/:id?projectId=...` resolves the task under
the given project, not the active one (see `taskWorkRoutes.js` and the
`buildRunnerAssignmentSummary` doc comment). A backend route test with two
projects and a cross-project `projectId` param pins this.

## Pass/fail criteria

- REPRODUCED: `api.getTask` spy is never called by `NowPlayingBar`; box shows
  the short id even though the title is one fetch away.
- FIXED: spy called once per missing cross-project task (deduplicated, like the
  widget's `hydrateRequestedRef`), box shows the hydrated title, and no
  existing bar test regresses.
- Scope note: fixing hydration alone still leaves the stage name raw when the
  viewer's pipe lacks the id — that half is Cause 1/4.
