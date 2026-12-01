<!-- KAINBAIN AUTO-GENERATED REPORT -->
# Stage Report: Automated tests

**Task:** Make the review path remote-aware so Files Changed shows Runner-pushed commits (Track A: best-effort fetch)
**Stage Type:** `ci`
**Model:** `default`
**Duration:** 342.526s
**Status:** FAILED

### Summary of Changes
Execution failed: CI command failed with exit code 1

### Execution Output
```

up to date, audited 118 packages in 2s

14 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

> kainbain@1.0.0 test
> node scripts/run-tests.mjs

Starting full project verification...
Fast-gate verdict dir: /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359 (verdict.json + untrimmed failed-branch logs land here)
✅ Settings duplicate check passed (43 files in 148ms)
✅ Frontend imports check passed (768 files in 582ms)
▸ started Unit Tests (api)
▸ started Unit Tests (frontend)
▸ started Unit Tests (runner)
▸ started Linting (api)
▸ started Linting (frontend)
▸ started Frontend Build
▸ started Security Script Tests
▸ started Dependency Check
▸ started Dependency Audit Gate
▸ started Proof Hygiene
▸ started Binary Guard
▸ started Harness Self-Tests
▸ started Container Tests
⏳ still running: Unit Tests (api) (30s), Unit Tests (frontend) (30s), Linting (frontend) (30s), Frontend Build (30s), Dependency Check (30s), Dependency Audit Gate (30s), Harness Self-Tests (30s)
⏳ still running: Unit Tests (api) (1m00s), Unit Tests (frontend) (1m00s), Linting (frontend) (1m00s), Frontend Build (1m00s), Dependency Check (1m00s), Harness Self-Tests (1m00s)
⏳ still running: Unit Tests (api) (1m30s), Unit Tests (frontend) (1m30s), Linting (frontend) (1m30s), Dependency Check (1m30s), Harness Self-Tests (1m30s)
⏳ still running: Unit Tests (api) (2m00s), Unit Tests (frontend) (2m00s), Linting (frontend) (2m00s)
⏳ still running: Unit Tests (api) (2m30s)
⏳ still running: Unit Tests (api) (3m00s)
⏳ still running: Unit Tests (api) (3m30s)
⏳ still running: Unit Tests (api) (4m00s)
Running Unit Tests (api)... [0;32mPASS[0m (265s)
Running Unit Tests (frontend)... [0;31mFAIL[0m (265s)
----------------------------------------------------------------------
Details for Unit Tests (frontend):
Full log: Unit Tests (frontend) → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/unit-tests-frontend.full.log
(trimmed 23999 of 24119 lines; showing the tail)

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at StageSkillsPanel (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/src/components/workflow/StageSkillsPanel.jsx:344:29)
    at Router (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9996:13)
    at MemoryRouter (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9906:3)
Warning: An update to StageSkillsPanel inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at StageSkillsPanel (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/src/components/workflow/StageSkillsPanel.jsx:344:29)
    at Router (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9996:13)
    at MemoryRouter (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9906:3)

[90mstderr[2m | src/components/workflow/StageSkillsPanel.test.jsx[2m > [22m[2mrefresh control re-fetches the skills library
[22m[39mWarning: An update to StageSkillsPanel inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at StageSkillsPanel (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/src/components/workflow/StageSkillsPanel.jsx:344:29)
    at Router (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9996:13)
    at MemoryRouter (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9906:3)
Warning: An update to StageSkillsPanel inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at StageSkillsPanel (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/src/components/workflow/StageSkillsPanel.jsx:344:29)
    at Router (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9996:13)
    at MemoryRouter (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9906:3)
Warning: An update to StageSkillsPanel inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
    at StageSkillsPanel (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/src/components/workflow/StageSkillsPanel.jsx:344:29)
    at Router (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9996:13)
    at MemoryRouter (/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/frontend/node_modules/react-router/dist/development/chunk-GR4NQCSD.js:9906:3)

 [32m✓[39m [30m[46m 1 [49m[39m src/components/workflow/StageSkillsPanel.test.jsx [2m([22m[2m28 tests[22m[2m)[22m[33m 1607[2mms[22m[39m

[31m⎯⎯⎯⎯⎯⎯⎯[39m[1m[41m Failed Tests 1 [49m[22m[31m⎯⎯⎯⎯⎯⎯⎯[39m

[41m[1m FAIL [22m[49m [30m[43m 0 [49m[39m src/hooks/useOnboarding.test.js[2m > [22museOnboarding[2m > [22mstays idle until enabled flips true
[31m[1mAssertionError[22m: expected null to deeply equal { runner: { …(3) }, …(6) }[39m

[32m- Expected:[39m
{
  "adoptable": [
    {
      "name": "foo",
      "path": "/repos/foo",
    },
  ],
  "complete": false,
  "hasRun": false,
  "projectCount": 0,
  "runner": {
    "hasFreshRunner": false,
    "nextAction": "approve-runner",
    "nextActionDetail": "Approve it.",
  },
  "steps": [
    {
      "detail": "Approve it.",
      "done": false,
      "id": "runner",
      "title": "Connect a Runner",
    },
  ],
  "taskCount": 0,
}

[31m+ Received:[39m
null

[36m [2m❯[22m src/hooks/useOnboarding.test.js:[2m66:36[22m[39m
    [90m 64|[39m       expect(result.current.loading).toBe(false);
    [90m 65|[39m     });
    [90m 66|[39m     expect(result.current.summary).toEqual(SUMMARY);
    [90m   |[39m                                    [31m^[39m
    [90m 67|[39m   });
    [90m 68|[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯[22m[39m


[2m Test Files [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m363 passed[39m[22m[90m (364)[39m
[2m      Tests [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m5041 passed[39m[22m[90m (5042)[39m
[2m   Start at [22m 21:54:03
[2m   Duration [22m 116.73s[2m (tests 49%, setup 21%, worker 9%, transform 8%, import 7%, environment 5%)[22m

----------------------------------------------------------------------
Running Unit Tests (runner)... [0;32mPASS[0m (265s)
Running Linting (api)... [0;32mPASS[0m (265s)
Running Linting (frontend)... [0;32mPASS[0m (265s)
Running Frontend Build... [0;32mPASS[0m (265s)
Running Security Script Tests... [0;32mPASS[0m (265s)
Running Dependency Check... [0;32mPASS[0m (265s)
Running Dependency Audit Gate... [0;31mFAIL[0m (265s)
----------------------------------------------------------------------
Details for Dependency Audit Gate:
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/dependency-audit-gate.full.log
check-dep-audit: allowlist entry #1243084 matched no current finding — remove it if the fix landed.
check-dep-audit: 10 non-allowlisted high/critical finding(s):
  - [critical] @earendil-works/pi-coding-agent@api range >=0.75.4 (#1250823 cross-spawn: Command injection on Windows when spawning batch files; #1251016 minimatch: Quadratic compile time for long wildcard patterns (regression in 11.0.0 `mergeRows`); #1251034 minimatch: minimatch.escape() output matches more or less than the literal input; #1251035 minimatch: Global pattern cache retains large expansions, enabling memory exhaustion)
  - [critical] @earendil-works/pi-mcp@api range >=0.99.0 (#1250823 cross-spawn: Command injection on Windows when spawning batch files)
  - [critical] @opencode-ai/sdk@api range <=0.0.0-beta-202608110357 || >=1.3.14 (#1250823 cross-spawn: Command injection on Windows when spawning batch files)
  - [critical] cross-spawn@api range 7.0.0 - 7.0.6 (#1250823 cross-spawn: Command injection on Windows when spawning batch files)
  - [high] minimatch@api range 7.4.0 - 11.0.7 (#1251016 minimatch: Quadratic compile time for long wildcard patterns (regression in 11.0.0 `mergeRows`); #1251034 minimatch: minimatch.escape() output matches more or less than the literal input; #1251035 minimatch: Global pattern cache retains large expansions, enabling memory exhaustion)
  - [high] ws@api range 8.0.0 - 8.22.2 (#1251030 ws: Memory exhaustion DoS via unbounded automatic pong responses)
  - [critical] cross-spawn@frontend range 7.0.0 - 7.0.6 (#1250823 cross-spawn: Command injection on Windows when spawning batch files)
  - [high] minimatch@frontend range 7.4.0 - 11.0.7 (#1251016 minimatch: Quadratic compile time for long wildcard patterns (regression in 11.0.0 `mergeRows`); #1251034 minimatch: minimatch.escape() output matches more or less than the literal input; #1251035 minimatch: Global pattern cache retains large expansions, enabling memory exhaustion)
  - [high] react-router@frontend range 7.0.0 - 7.18.4 (#1250826 React Router: Unauthenticated denial of service via unbounded route-manifest path expansion during SSR document rendering; #1250828 React Router: Prototype Pollution via Vendored turbo-stream Deserializer)
  - [high] ws@frontend range 8.0.0 - 8.22.2 (#1251030 ws: Memory exhaustion DoS via unbounded automatic pong responses)
Fix the finding (preferred) or add a dated entry to scripts/dep-audit-allowlist.json.
----------------------------------------------------------------------
Running Proof Hygiene... [0;32mPASS[0m (265s)
Running Binary Guard... [0;32mPASS[0m (265s)
Running Harness Self-Tests... [0;32mPASS[0m (265s)
Running Container Tests... [0;32mPASS[0m (265s)
KAINBAIN_FAST_GATE_RESULT ok=false failedBranches="Unit Tests (frontend);Dependency Audit Gate" canary=skipped_due_to_fast_gate_failure verdict="/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/verdict.json"
Fast-gate verdict: FAILED — Unit Tests (frontend), Dependency Audit Gate
Canary: SKIPPED (fast-gate failed; deferred to the next green gate, never dropped)
Full log: Unit Tests (frontend) → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/unit-tests-frontend.full.log
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/dependency-audit-gate.full.log
Verdict file: /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/verdict.json

Running Canary Tests... SKIP (fast-gate failed: Unit Tests (frontend), Dependency Audit Gate; verdict at /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/verdict.json)
KAINBAIN_FAST_GATE_RESULT ok=false failedBranches="Unit Tests (frontend);Dependency Audit Gate" canary=skipped_due_to_fast_gate_failure verdict="/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/verdict.json"
Fast-gate verdict: FAILED — Unit Tests (frontend), Dependency Audit Gate
Canary: SKIPPED (fast-gate failed; deferred to the next green gate, never dropped)
Full log: Unit Tests (frontend) → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/unit-tests-frontend.full.log
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/dependency-audit-gate.full.log
Verdict file: /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261201-215359/verdict.json


```

### Modified Files
- (No files modified / inspection only)

### Verification Status
- Stage execution failed with error: CI command failed with exit code 1
- Triggered fallback routing.