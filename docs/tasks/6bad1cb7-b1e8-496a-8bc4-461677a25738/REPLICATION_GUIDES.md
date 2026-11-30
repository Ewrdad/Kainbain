# Replication guides — "UI hides human-readable names on a different project/pipe"

Task: `6bad1cb7-b1e8-496a-8bc4-461677a25738`
Source: [WIDE_NET_ANALYSIS.md](./WIDE_NET_ANALYSIS.md) (5 candidate causes).
Screenshot: `assets/image.png` — Now Playing bar runner box shows `278cd8c8` + `3`
(short task id + raw stage id) instead of task title + stage name.

## Which guide to run first

Read the live `GET /runners/monitor` payload for the affected hold (see
[cause-3 guide](./replicate-cause-3-version-skew.md) for the safe read-only command —
do NOT touch prod without explicit user permission). Then:

- Payload **has** `taskTitle`/`stageName`, but the Now Playing bar still shows
  ids → [Cause 1](./replicate-cause-1-nowplaying-bar.md) (frontend gap, bar ignores the fields).
- Payload **has null** `taskTitle`/`stageName` → [Cause 2](./replicate-cause-2-backend-nulls.md)
  (backend resolution miss).
- Payload **has no such keys at all** → [Cause 3](./replicate-cause-3-version-skew.md)
  (old backend predates commit `e8b5874a`).
- Stage shows a readable but **wrong** name, or `3` only on some pipes →
  [Cause 4](./replicate-cause-4-stage-id-collision.md) (per-workflow stage-id namespace).
- Task title is an id even though `GET /tasks/:id?projectId=...` would return it →
  [Cause 5](./replicate-cause-5-no-hydration.md) (bar never hydrates cross-project tasks).

## Matrix

| Cause | Guide | Replicable without agents/prod? | Needs prod/live? |
| --- | --- | --- | --- |
| 1 — bar ignores global identity | [replicate-cause-1](./replicate-cause-1-nowplaying-bar.md) | Yes — frontend unit test | No |
| 2 — backend resolves nulls | [replicate-cause-2](./replicate-cause-2-backend-nulls.md) | Yes — backend unit test with stub stores | Only to confirm live (read-only curl, flagged) |
| 3 — version skew (old backend) | [replicate-cause-3](./replicate-cause-3-version-skew.md) | Partially — simulate by stripping fields | Yes to confirm (build number / live payload, flagged) |
| 4 — stage-id namespace miss/collision | [replicate-cause-4](./replicate-cause-4-stage-id-collision.md) | Yes — frontend unit tests | Only to confirm real id reuse (read-only, flagged) |
| 5 — bar has no hydration path | [replicate-cause-5](./replicate-cause-5-no-hydration.md) | Yes — component test spying on `api.getTask` | No |

## Manual end-to-end reproduction (flagged — needs real agents)

The full visual repro — start two projects/pipes, get a Runner busy on a task
in pipe B, view pipe A, look at the Now Playing bar — requires invoking real
agents/Runners and touching live fleet state. **Do not attempt without explicit
user permission.** Every guide below instead reproduces its cause with unit or
component tests against stubbed data, which is sufficient to prove the defect
and to TDD the fix. The one exception is Cause 3, which by definition needs a
live old build to *confirm* (simulating it locally only proves the UI's
fallback behavior, not that skew is what happened in the screenshot).

## Test commands used by the guides

```bash
# Frontend unit/component tests (from repo root)
cd frontend && npx vitest run src/components/layout/NowPlayingBar.test.jsx
cd frontend && npx vitest run src/components/observability/widgets/PerRunnerTasksWidget.test.jsx

# Backend unit tests (from repo root; vitest workspace — adjust path filter)
npx vitest run api/flow/runnerAssignmentSummary
```

All test snippets below are TDD *failing-test-first* sketches: they assert the
desired human-readable behavior, so they FAIL on current `main` where the cause
is real, and PASS once fixed — except where the guide says otherwise.
