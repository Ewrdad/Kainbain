# REPLICATION — Cause C: server newline handling (`title` vs `goal`)

**WIDE_NET ref:** §2.3 + §3 Cause C.
**Claim:** `POST /tasks` preserves `goal` byte-identically (survey q6 hypothesis ruled out for `goal`); newline destruction happens only to `title` via `_sanitizeTaskTitle` (`api/work/taskIdentity.js:11-20`, `[\r\n]+ → ' '`), applied on create (`resolveTaskTitleAndGoal`), on `PATCH` (`taskWorkRoutes.js:486`), and in `updateTask` (`taskLifecycle.js:505`). `PATCH` also edge-trims `goal` (`taskWorkRoutes.js:493`, `.trim()`). The UI auto-save (`frontend/src/hooks/useTaskGoalDraft.js` `persistGoal` sends `{title: val, goal: val}`) therefore always flattens the stored *title* while the *goal* keeps interior newlines.
**Replicable:** YES on dev (safe). Read-only `GET` on prod is safe; any `POST`/`PATCH` on prod needs permission.

## 1. Safe replication

### A. Read-only on prod (no permission needed)

```bash
KB=http://localhost:3100
# KB-6FAD: storage preserved newlines, body==goal
curl -s "$KB/tasks/6fadd7c4-1ee4-42cd-a08f-0675b6a31868" \
  | python3 -c "import json,sys; d=json.load(sys.stdin); g=d.get('goal',''); print('goal nl:',g.count(chr(10))); print('body==goal:',d.get('body')==g); print('title has nl:',chr(10) in (d.get('title') or ''))"
```

Expected: `goal nl: 6`, `body==goal: True`, title single-line → proves create did not strip `goal`.

### B. Throwaway round-trip on DEV only (no permission needed on dev)

```bash
KB=http://localhost:3100  # point at a DEV backend, never prod for this step
GOAL=$(printf '## Hdr\n\n- a\n- b\n\n```mermaid\ngraph TD;A-->B;\n```\n\nBody line 1\nBody line 2')
curl -s -X POST "$KB/tasks" -H 'Content-Type: application/json' \
  -d "$(python3 -c "import json,os; print(json.dumps({'title':'probe','goal':os.environ['GOAL'],'stageId':'Idea'}))")" | tee /tmp/created.json
ID=$(python3 -c "import json; print(json.load(open('/tmp/created.json')).get('id'))")
curl -s "$KB/tasks/$ID" | python3 -c "import json,sys,os; d=json.load(sys.stdin); print('roundtrip identical:', d.get('goal')==os.environ['GOAL'])"
# PATCH edge-trim probe:
curl -s -X PATCH "$KB/tasks/$ID" -H 'Content-Type: application/json' \
  -d "$(python3 -c "import json,os; print(json.dumps({'goal':'\n\n'+os.environ['GOAL']+'\n\n'}))")" >/dev/null
curl -s "$KB/tasks/$ID" | python3 -c "import json,sys,os; d=json.load(sys.stdin); print('edge-trimmed:', repr(d.get('goal','')[:8]))"
```

Expected: create round-trips byte-identical (interior `\n`, headers, mermaid fence intact); PATCH strips only leading/trailing blank lines.

### C. Code pointers (no run needed)

- `api/work/taskWorkRoutes.js:124-149` (`taskGoal = goal || title`, "goal rides through byte-identical"), `:486` (title sanitize on PATCH), `:493` (goal `.trim()`).
- `api/work/taskIdentity.js:11-20` (`_sanitizeTaskTitle`), `~78-88` (`resolveTaskTitleAndGoal` returns goal verbatim).
- `api/work/taskPersistence.js:129-156, 721-749` (`# Goal` write + fence-aware `extractGoalSection`).
- `frontend/src/hooks/useTaskGoalDraft.js` (`persistGoal` sends `{title: val, goal: val}`).

## 2. Suggested regression tests (examples)

```js
// Example: goal is byte-identical through create; title is flattened
import { _sanitizeTaskTitle, resolveTaskTitleAndGoal } from './api/work/taskIdentity.js';
test('multiline markdown goal survives title resolution', () => {
  const goal = '## H\n\n- a\n- b\n\n```mermaid\ngraph TD;A-->B;\n```';
  const { goal: out } = resolveTaskTitleAndGoal({ title: goal, goal });
  expect(out).toBe(goal);
});
test('title collapses newlines', () => {
  expect(_sanitizeTaskTitle('line one\nline two')).toBe('line one line two');
});
```

Plus an API-level test: `POST` a mermaid-bearing goal to a test store and assert `GET` returns it unchanged; `PATCH` with surrounding blank lines and assert only edges trimmed.

## 3. ⚠️ NEEDS PERMISSION — prod writes

> ⚠️ Do not `POST`/`PATCH` throwaway tasks on the production project, and do not re-save a prod ticket in the UI to "test" formatting, without explicit user permission — both mutate prod data (and UI auto-save rewrites `title`). The read-only `GET` checks in §1A are the most you should do on prod unprompted.
