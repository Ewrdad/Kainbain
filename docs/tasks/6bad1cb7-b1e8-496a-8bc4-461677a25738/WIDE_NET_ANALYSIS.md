# Wide-Net Analysis — "UI hides human-readable names for tasks on a different project/pipe"

Task: `6bad1cb7-b1e8-496a-8bc4-461677a25738`
Stage: investigatory only (no solutions proposed).

## 1. Bug report reading

Screenshot (`assets/image.png`) shows the bottom status bar in "fleet mode":

```
RUNNERS 3
● local-alpha  [pause] [skip]
  278cd8c8
  3
```

- The `RUNNERS n` header label is rendered only by the `NowPlayingBar` runner
  boxes (`frontend/src/components/layout/NowPlayingBar.jsx:368`:
  `` `Runners ${runnerBoxes.length}` `` with an uppercase label class).
- Inside each box, the three stacked lines are the runner id, then
  `box.taskName`, then `box.stageName` (`NowPlayingBar.jsx:459-461`).
- `278cd8c8` is exactly the first 8 characters of task id
  `278cd8c8-6d84-44df-b63d-9363b07d933f` (a real task branch exists:
  `kb/278cd8c8-...`, see git log). `3` is a raw stage id (stage ids are plain
  strings, often numeric — e.g. fixtures use `{ id: '3', name: 'In Progress' }`
  in `frontend/src/components/layout/NowPlayingBar.test.jsx`).

So the reported symptom, on this surface, is: **for a runner busy on a task
that belongs to another project or pipe, the box shows the short task id and
the raw stage id instead of the task title and stage name.**

## 2. Survey evidence

Note: the stage prompt references
`docs/tasks/6bad1cb7-b1e8-496a-8bc4-461677a25738/SURVEY.md`, which **does not
exist** for this task (the folder contains only `task-spec-20261127-193351.md`
and `assets/image.png`; no SURVEY.md was ever committed on branch
`kb/6bad1cb7-...` — `git log --all -- docs/tasks/6bad1cb7.../` shows only
commit `6306f0a0`).

The survey results that directly concern this bug live under a related past
task, `docs/tasks/350ca162-afaf-4d33-9d58-25955887db82/SURVEY.md`
("You are viewing one pipeline, but a runner is busy doing work for a
different pipeline. What should that runner's card show?"). All four answers
selected the recommended option:

- q1: show **the real details from the other pipeline: which job and step it is
  working on** (not "busy on another pipeline").
- q2: the runners list looks the same on every pipeline page.
- q3: clicking the runner jumps to that job in the other pipeline.
- q4: **live progress: the current job and step name**, updating as work moves.

That task (`350ca162`) shipped commit `e8b5874a`, which added the backend
global-identity fields and wired them into the observability surfaces — see
Cause 1 for the gap that commit left.

## 3. How the data flows (context for the causes)

- `GET /runners/monitor` is project-agnostic and returns `liveAssignments`
  from `claimStore.liveHolds()` (`api/flow/runnerRoutes.js:642-694`). Each
  assignment is enriched by `buildRunnerAssignmentSummary(...)`
  (`api/flow/runnerRoutes.js:672`, `api/flow/runnerAssignmentSummary.js`) with
  `projectName`, `workflowName`, `taskTitle`, `taskGoal`, `taskStatus`,
  `stageName` — resolved from the **held task's own** project/workflow, never
  from the viewer's selected pipeline.
- The stage id on the assignment comes from the runner-reported progress
  event: `executionLedger.stageFor(executionId)` (`api/flow/executionLedger.js:795`),
  which the runner sends as `String(task.currentStageId ?? ...)`
  (`runner/daemon.js:1941,2615`).
- The frontend context's `tasks` list is **active-project-only**
  (`GET /tasks?projectId=...`, `api/work/taskWorkRoutes.js:161+`;
  `fetchTasks(projectId)` in `frontend/src/context/KainBainContext.jsx:176,269`),
  and `stages` is **active-workflow-only** (`stages: workflow.stages`,
  `KainBainContext.jsx:366`).
- `PerRunnerTasksWidget` (observability dashboard + mobile monitor) consumes
  the assignment's global identity: `resolveAssignmentTask`
  (`PerRunnerTasksWidget.jsx:117-141`) and `resolveAssignmentStageName`
  (`:153-165`), plus one-shot cross-project hydration via
  `api.getTask(a.projectId, a.taskId)` (`:283-316`; `api.getTask` is
  `(projectId, taskId) => ...`, `frontend/src/services/api.js:38`).
- `NowPlayingBar.resolveRunnerBoxes` does **none** of that (see Cause 1).

## 4. Candidate causes

### Cause 1 — The Now Playing bar's runner boxes never read the assignment's global identity (frontend gap in `resolveRunnerBoxes`)

Mechanism: `resolveRunnerBoxes` (`frontend/src/components/layout/NowPlayingBar.jsx:100-176`)
builds each box's `taskName`/`stageName` only from the view-scoped lists:
`taskById` from the context `tasks` (active project only) and `stageById`
from the context `stages` (active workflow only):

- `stageNameFor(a.stageId, task)` (`:132-141`) looks up `a.stageId` in the
  **viewer's** stage list and falls back to `String(id)` — it never reads
  `a.stageName`. It also returns on the first non-empty id without trying
  `task?.currentStageId`, and for a cross-project task `task` is null anyway.
- `taskNameFor(task, a.taskId)` (`:143-146`) is
  `formatTaskTitleFirstLine(task || '', '') || taskId.slice(0, 8)` — with
  `task === null` (task not in the active project's list) this yields the
  short id, i.e. exactly `278cd8c8`. It never reads `a.taskTitle`/`a.taskGoal`.

So for any assignment whose task is not in the currently viewed project/pipe,
the box renders `278cd8c8` + `3` — precisely the screenshot.

Evidence:
- `frontend/src/components/layout/NowPlayingBar.jsx:132-176, 368, 459-461`.
- Commit `e8b5874a` (task `350ca162`, 2026-11-07) added
  `api/flow/runnerAssignmentSummary.js` and wired `taskTitle`/`stageName`
  into `PerRunnerTasksWidget.jsx`, `ObservabilityDashboard.jsx`,
  `MobileMonitorView.jsx`, and `KainBainContext.jsx` (`openRunnerTask`) —
  **but not into `NowPlayingBar.jsx`** (`git show e8b5874a --stat` lists 15
  files, NowPlayingBar among none of them; `git log -- NowPlayingBar.jsx`
  shows no cross-pipeline identity commit).
- The plan for that task scoped "Runner card" to the widget only:
  `docs/tasks/350ca162-.../IMPLEMENTATION_PLAN.md:38` ("Runner card = desktop
  `PerRunnerTasksWidget` card and compact mobile row").
- No test in `NowPlayingBar.test.jsx` covers an assignment carrying
  `taskTitle`/`stageName` while the task is absent from `tasks`
  (`resolveRunnerBoxes` tests at `:832-858` only cover empty/duplicate/idle).
- Contrast: the widget's resolvers explicitly exist for this case
  (`PerRunnerTasksWidget.jsx:105-165` doc comments: "keeps cross-pipeline
  Runners named even when the viewer looks at another pipeline").

Pros:
- Matches the screenshot surface exactly (`RUNNERS n` header + box layout are
  unique to `NowPlayingBar`).
- Explains **both** hidden names at once (task and stage) and why "different
  project **or pipe**" triggers it: both `tasks` and `stages` in context are
  scoped to the selected project/workflow (`KainBainContext.jsx:366`,
  `GET /tasks?projectId=`).
- The data needed is already on the wire (`/runners/monitor` sends
  `taskTitle`/`stageName`), so the gap is purely that this one component
  ignores it.

Cons:
- Does not explain raw ids on the observability surfaces (dashboard/mobile),
  which do read the fields — if the reporter also saw ids there, another
  cause (2 or 3) must also be active.
- On current `main` the backend always sends the fields, so this cause alone
  says nothing about backend-side failures.

### Cause 2 — Backend global-identity resolution can come back null for cross-project holds

Mechanism: `buildRunnerAssignmentSummary`
(`api/flow/runnerAssignmentSummary.js:23-103`) is best-effort with try/catch
around every lookup:

- `projectStore.getProject(hold.projectId)` reads only the in-memory
  `projects` map (`api/projectStore.js:1469-1471`); if the holding project is
  not loaded (not scanned/registered, hidden, or the backend restarted and
  the project is not yet prepared), `project` is null.
- `taskStore.getTask(projectId, taskId)` similarly yields null when the task
  record can't be read for that project.
- When both miss, `taskTitle`/`stageName` stay null; even the widget's
  fallbacks then degrade (`resolveAssignmentTask` → null → "Task details
  unavailable"; `resolveAssignmentStageName` → `String(stageId)`).
- Stage resolution uses `resolveStagesForTask(project, task)`
  (`api/flow/stageResolution.js:24-34`): a workflow-scoped task uses its
  workflow's stages, otherwise `project.stages`. If the task sits on a
  non-default pipe whose stages are not where the lookup expects, the stage
  is not found and `summary.stageName` falls back to the **raw reported id**
  (`runnerAssignmentSummary.js:88-95`).

Evidence:
- `api/flow/runnerAssignmentSummary.js` (whole file; nulls documented in the
  MARK comment: "nulls when unresolvable").
- `api/flow/stageResolution.js:24-34`; `api/projectStore.js:1469-1471`,
  `:2431-2451`.
- `api/flow/runnerRoutes.js:642-672` (the monitor maps every live hold
  through the summary, project-agnostic by design).

Pros:
- Explains raw ids / "details unavailable" on the surfaces that **do** read
  the fields (widget card/row), e.g. after a backend restart before all
  projects are prepared, or for hidden/archived projects.
- Explains flakiness: same runner, same task — names appear when the project
  is loaded and vanish when it isn't.
- The stage fallback to the raw reported id directly produces a bare `3`.

Cons:
- For the screenshot's surface (NowPlayingBar) these fields are ignored
  regardless, so this cause cannot by itself produce the screenshot.
- `getProject` covers every registered project, so triggering it needs a
  specific edge (unloaded/hidden project, unreadable task store), not the
  common case.

### Cause 3 — Version skew: backend older than the frontend that expects the identity fields

Mechanism: the `taskTitle`/`stageName`/... fields on `/runners/monitor` were
added in commit `e8b5874a` (2026-11-07) and are explicitly "additive; older UI
ignores unknown keys" (`api/flow/runnerRoutes.js:668-671`). The converse — an
older **backend** serving a newer frontend — means the assignment objects
carry only ids. The widget code anticipates exactly this: "the card keeps its
honest 'details unavailable' state on old backends"
(`PerRunnerTasksWidget.jsx:111-113`), and the compact row shows
`formatShortRunnerTaskId` regardless. Deployments roll out gradually (see the
Rollout survey `docs/tasks/683f0bfd-9132-41e1-b468-2cb8c428e08c/SURVEY.md`
q3: runners/backend take hours or more to converge to a recommended build).

Evidence:
- `api/flow/runnerRoutes.js:668-671` (additive-fields comment);
  `frontend/src/components/observability/widgets/PerRunnerTasksWidget.jsx:111-113, 199` ("old backends");
  `docs/tasks/683f0bfd-.../SURVEY.md` q3 (gradual rollout timing).

Pros:
- Explains a fleet-wide, simultaneous appearance of raw ids right after a UI
  release, with no code defect on current `main`.
- No change to the current codebase is needed to reproduce it — just an old
  backend build (check `build.json` / `#B<n>` header vs `e8b5874a`).

Cons:
- Purely environmental: on current `main` the backend sends the fields, and
  the screenshot's surface ignores them anyway, so skew alone cannot explain
  the NowPlayingBar boxes.
- Hard to confirm from the repo alone; needs the live `GET /runners/monitor`
  payload or deploy build number.

### Cause 4 — Stage ids are per-workflow and every lookup is id-string-based, so cross-pipe lookups miss (or collide)

Mechanism: stage ids are plain per-workflow strings (numeric `'1','2','3'`
in the bar's own test fixtures, slugs like `s-1`/`merge-1` elsewhere). All
name resolution is by `String(id)` equality:

- Frontend bar: `stageById` is built from the **viewer's** `stages`
  (`NowPlayingBar.jsx:126-131`), so a stage id from another pipe that doesn't
  exist in the current workflow falls through to `String(id)` → bare `3`.
- Widget: `resolveAssignmentStageName` checks the **view's** stages **first**
  (`PerRunnerTasksWidget.jsx:153-165`) and only then the assignment's global
  `stageName`. If two pipes both use id `'3'` with different names, the widget
  shows the viewer's stage name — human-readable but wrong; if the id is
  absent, it uses the global `stageName` (correct) or the raw id (bug).
- Backend: `stages.find((s) => String(s?.id) === reported)` against the task's
  own workflow (`runnerAssignmentSummary.js:80-86`).

Evidence:
- `frontend/src/components/layout/NowPlayingBar.jsx:126-141`;
  `frontend/src/components/observability/widgets/PerRunnerTasksWidget.jsx:153-165`;
  `api/flow/runnerAssignmentSummary.js:80-95`; stage-id shapes in
  `frontend/src/components/layout/NowPlayingBar.test.jsx` (`{ id: '3', name: 'In Progress' }`)
  and `api/flow/commandStages.test.js` (`currentStageId: "merge-1"`).

Pros:
- Explains why the stage shows as `3` rather than a wrong-but-readable name
  on the bar: the viewer's pipe simply has no stage with id `'3'`.
- Explains why "pipe" (not just project) matters: same project, different
  workflow → different stage-id namespace.
- Also flags the mirror-image hazard (id collision across pipes → wrong
  name), which matters for judging any fix.

Cons:
- On surfaces that trust the backend's `stageName` (widget full card), the
  name should resolve correctly from the task's own workflow — so this cause
  only bites where the viewer's list is consulted first (the bar, and the
  widget's id-first order).
- The runner reports the real `currentStageId` (`runner/daemon.js:1941`),
  so the id itself is not garbage; it's the namespace scoping that fails.

### Cause 5 — The bar has no cross-project hydration path (view-scoped data only)

Mechanism: even where a resolver *wants* a title, the only task objects the
bar has are the active project's (`tasks` from `fetchTasks(projectId)`,
`KainBainContext.jsx:176,269`; `GET /tasks?projectId=` is project-scoped,
`api/work/taskWorkRoutes.js:161-200`). `PerRunnerTasksWidget` added one-shot
hydration for exactly this — `api.getTask(a.projectId, a.taskId)` once per
missing cross-pipeline task (`PerRunnerTasksWidget.jsx:241-258, 283-316`;
`api.getTask: (projectId, taskId) => ...`, `frontend/src/services/api.js:38`)
— but `NowPlayingBar`/`resolveRunnerBoxes` has no equivalent, so
`taskById.get(String(a.taskId))` is null for any other-pipeline task and
`taskNameFor` degrades to the 8-char id.

Evidence:
- `NowPlayingBar.jsx:118-124, 164-170`; `KainBainContext.jsx:176,269,366`;
  `api/work/taskWorkRoutes.js:161+`; hydration contrast in
  `PerRunnerTasksWidget.jsx:241-258` and `frontend/src/services/api.js:38`.

Pros:
- Pinpoints the data-availability half of the bar's problem: the title is
  fetchable (`GET /tasks/:id?projectId=...` accepts any project), the bar just
  never fetches it.
- Explains why the task name (as opposed to the stage name) is an id on the
  bar even though the monitor payload already carries `taskTitle`.

Cons:
- Heavily overlapping with Cause 1 — same function, same lines; listed
  separately because the evidence (missing hydration vs ignored fields) and
  the surfaces affected differ.
- Only explains the task name, not the stage name.

## 5. Evidence index

| Evidence | Location |
| --- | --- |
| Screenshot: `RUNNERS 3` / `local-alpha` / `278cd8c8` / `3` | `docs/tasks/6bad1cb7-.../assets/image.png` |
| Bar label + box lines | `frontend/src/components/layout/NowPlayingBar.jsx:368, 427, 459-461` |
| Bar resolvers (view-scoped only) | `NowPlayingBar.jsx:118-176` (`stageNameFor:132`, `taskNameFor:143`) |
| Context scoping (`tasks` per project, `stages` per workflow) | `frontend/src/context/KainBainContext.jsx:176, 269, 366` |
| Project-scoped task list | `api/work/taskWorkRoutes.js:161+` (`GET /tasks?projectId=`) |
| Monitor endpoint + identity enrichment | `api/flow/runnerRoutes.js:642-694` (`buildRunnerAssignmentSummary` at `:672`) |
| Backend identity resolver + null fallbacks | `api/flow/runnerAssignmentSummary.js` (stage fallback `:88-95`) |
| Stage resolution per workflow | `api/flow/stageResolution.js:24-34` |
| Runner-reported stage id | `runner/daemon.js:1941, 2615`; ledger `api/flow/executionLedger.js:795` |
| Widget resolvers that DO use global identity + hydration | `PerRunnerTasksWidget.jsx:105-165, 241-316`; `frontend/src/services/api.js:38` |
| Commit that added identity, surfaces wired (not the bar) | `e8b5874a` (task `350ca162`); `git show e8b5874a --stat` |
| Survey: cross-pipeline runner card should show real job+step names | `docs/tasks/350ca162-afaf-4d33-9d58-25955887db82/SURVEY.md` (q1-q4 answers) |
| Survey: gradual rollout timing (version-skew plausibility) | `docs/tasks/683f0bfd-9132-41e1-b468-2cb8c428e08c/SURVEY.md` q3 |
| Named SURVEY.md for this task | **missing** — `docs/tasks/6bad1cb7-.../` has no `SURVEY.md` |
| Real task id behind `278cd8c8` | branch `kb/278cd8c8-6d84-44df-b63d-9363b07d933f` (git log) |

## 6. Open questions for later stages

- Which build is live on the backend/frontend when the screenshot was taken
  (`#B<n>` header vs `e8b5874a`) — decides whether Cause 3 applies.
- Does the live `GET /runners/monitor` payload actually carry `taskTitle`/
  `stageName` for the `278cd8c8` hold — decides between Cause 1/5 (frontend)
  and Cause 2 (backend nulls).
- Do other pipes reuse numeric stage ids (collision case in Cause 4)?
