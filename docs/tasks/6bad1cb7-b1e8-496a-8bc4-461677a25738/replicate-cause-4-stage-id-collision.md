# Cause 4 — Stage ids are per-workflow; cross-pipe lookups miss (or collide)

**Replicable:** yes, fully local. No agents, no prod needed. Confirming that
real pipes reuse ids needs a read-only config look — flagged.

## What it is

Stage ids are plain per-workflow strings (numeric `'1','2','3'` in the bar's
fixtures; slugs like `merge-1` elsewhere). Every name lookup is
`String(id)` equality against some list:

- Bar: `stageById` from the **viewer's** `stages` (`NowPlayingBar.jsx:126-141`).
  Other pipe's id missing there → falls through to `String(id)` → bare `3`.
- Widget: `resolveAssignmentStageName` checks the **view's** stages **first**
  (`PerRunnerTasksWidget.jsx:153-165`), then global `stageName`. Same id in
  both pipes with different names → shows the viewer's name: readable but
  WRONG (mirror-image hazard). Id absent → global name (correct) or raw id.
- Backend: `stages.find(String(s?.id) === reported)` against the task's own
  workflow (`runnerAssignmentSummary.js:80-86`) — correct namespace, so this
  leg only bites when the wrong stage list is resolved (Cause 2 / case C).

## Repro steps (unit level, ~5 minutes)

```js
import { resolveRunnerBoxes } from './NowPlayingBar.jsx';
import { resolveAssignmentStageName }
  from './PerRunnerTasksWidget.jsx';

// Miss: viewer's pipe has no stage '3' → raw id
const miss = resolveRunnerBoxes({
  assignments: [{ runnerId: 'r', taskId: 't-other', stageId: '3',
                  taskTitle: 'X', stageName: 'Deploy' }],
  tasks: [], stages: [{ id: '1', name: 'Queued' }],
  runners: [{ runnerId: 'r', status: 'active' }],
});
console.log(miss[0].stageName); // BUG: '3' (ignores global 'Deploy' too — Cause 1 overlap)

// Collision: both pipes use id '3' with different names → wrong-but-readable
console.log(resolveAssignmentStageName(
  { stageId: '3', stageName: 'Deploy' },        // held task's real stage
  [{ id: '3', name: 'In Progress' }],           // VIEWER's pipe stage '3'
)); // 'In Progress' — human-readable, but the wrong pipe's name
```

## TDD test sketches

```js
test('bar falls back to raw id when viewer pipe lacks the stage (miss)', () => {
  const boxes = resolveRunnerBoxes({
    assignments: [{ runnerId: 'r', taskId: 't', stageId: '3' }],
    tasks: [], stages: [{ id: '1', name: 'Queued' }],
    runners: [{ runnerId: 'r', status: 'active' }],
  });
  expect(boxes[0].stageName).toBe('3'); // current behavior: documents the miss
});

test('widget prefers viewer stage name on id collision across pipes', () => {
  expect(resolveAssignmentStageName(
    { stageId: '3', stageName: 'Deploy' },
    [{ id: '3', name: 'In Progress' }],
  )).toBe('In Progress'); // current behavior: flags the collision hazard
});
```

Both PASS on current `main` — they pin today's behavior so any fix can decide
deliberately: miss → should prefer global `stageName`; collision → should
prefer the assignment's own `stageName` over the viewer's list (or at least
not silently show the wrong pipe's name). A fix-TDD test would assert
`'Deploy'` in both cases and FAIL today.

## Real-id-reuse check (FLAGGED — read-only, ask before touching prod)

```bash
# Do the project's pipes actually reuse numeric stage ids?
grep -rn '"id": "3"' <project-cwd>/.kainbain/project.json
```

Or inspect workflow stage lists via the API (`GET /workflows?projectId=...`).
This only tells you whether the collision half is plausible in this
deployment. Read-only, but still ask before querying prod.

## Pass/fail criteria

- REPRODUCED (miss): bar shows `'3'` when the viewer's pipe lacks that id.
- REPRODUCED (collision): widget shows the viewer's pipe's name for a shared id.
- RULED OUT as the screenshot's story if every pipe uses globally unique stage
  ids AND the viewer pipe contains id `'3'` (then a readable name would have
  shown — the screenshot's bare `3` points back to miss + Cause 1).
