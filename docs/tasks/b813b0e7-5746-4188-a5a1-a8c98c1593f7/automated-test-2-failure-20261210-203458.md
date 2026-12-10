<!-- KAINBAIN AUTO-GENERATED REPORT -->
# Stage Report: automated test 2

**Task:** Make the review path remote-aware so Files Changed shows Runner-pushed commits (Track A: best-effort fetch)
**Stage Type:** `ci`
**Model:** `default`
**Duration:** 325.714s
**Status:** FAILED

### Summary of Changes
Execution failed: CI command failed with exit code 1

### Execution Output
```

up to date, audited 118 packages in 1s

14 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

> kainbain@1.0.0 test
> node scripts/run-tests.mjs

Starting full project verification...
Fast-gate verdict dir: /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940 (verdict.json + untrimmed failed-branch logs land here)
✅ Settings duplicate check passed (43 files in 242ms)
✅ Frontend imports check passed (778 files in 410ms)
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
⏳ still running: Unit Tests (api) (30s), Unit Tests (frontend) (30s), Unit Tests (runner) (30s), Linting (api) (30s), Linting (frontend) (30s), Frontend Build (30s), Dependency Check (30s), Dependency Audit Gate (30s), Harness Self-Tests (30s)
⏳ still running: Unit Tests (api) (1m00s), Unit Tests (frontend) (1m00s), Linting (frontend) (1m00s), Frontend Build (1m00s), Dependency Check (1m00s), Harness Self-Tests (1m00s)
⏳ still running: Unit Tests (api) (1m30s), Unit Tests (frontend) (1m30s), Linting (frontend) (1m30s), Frontend Build (1m30s), Dependency Check (1m30s), Harness Self-Tests (1m30s)
⏳ still running: Unit Tests (api) (2m00s), Linting (frontend) (2m00s), Harness Self-Tests (2m00s)
⏳ still running: Unit Tests (api) (2m30s), Harness Self-Tests (2m30s)
⏳ still running: Unit Tests (api) (3m00s)
⏳ still running: Unit Tests (api) (3m30s)
⏳ still running: Unit Tests (api) (4m00s)
⏳ still running: Unit Tests (api) (4m30s)
⏳ still running: Unit Tests (api) (5m00s)
Running Unit Tests (api)... [0;32mPASS[0m (318s)
Running Unit Tests (frontend)... [0;32mPASS[0m (318s)
Running Unit Tests (runner)... [0;32mPASS[0m (318s)
Running Linting (api)... [0;32mPASS[0m (318s)
Running Linting (frontend)... [0;32mPASS[0m (318s)
Running Frontend Build... [0;32mPASS[0m (318s)
Running Security Script Tests... [0;32mPASS[0m (318s)
Running Dependency Check... [0;32mPASS[0m (318s)
Running Dependency Audit Gate... [0;31mFAIL[0m (318s)
----------------------------------------------------------------------
Details for Dependency Audit Gate:
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/dependency-audit-gate.full.log
check-dep-audit: 1 non-allowlisted high/critical finding(s):
  - [high] dompurify@frontend range <=3.4.18 (#1251466 DOMPurify: SAFE_FOR_TEMPLATES bypass: template expressions reassemble when sanitized output is reparsed (nested <form> and orphaned end tags); #1251537 DOMPurify SAFE_FOR_TEMPLATES bypass: nested <form> makes a template expression reassemble when sanitized output is reparsed)
Fix the finding (preferred) or add a dated entry to scripts/dep-audit-allowlist.json.
----------------------------------------------------------------------
Running Proof Hygiene... [0;32mPASS[0m (318s)
Running Binary Guard... [0;32mPASS[0m (318s)
Running Harness Self-Tests... [0;32mPASS[0m (318s)
Running Container Tests... [0;32mPASS[0m (318s)
KAINBAIN_FAST_GATE_RESULT ok=false failedBranches="Dependency Audit Gate" canary=opted_out verdict="/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/verdict.json"
Fast-gate verdict: FAILED — Dependency Audit Gate
Canary: opted out (--no-canary)
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/dependency-audit-gate.full.log
Verdict file: /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/verdict.json

KAINBAIN_FAST_GATE_RESULT ok=false failedBranches="Dependency Audit Gate" canary=opted_out verdict="/home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/verdict.json"
Fast-gate verdict: FAILED — Dependency Audit Gate
Canary: opted out (--no-canary)
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/dependency-audit-gate.full.log
Verdict file: /home/[REDACTED]/.kainbain/runner-work/kb-b813b0e7-5746-4188-a5a1-a8c98c1593f7/docs/tasks/b813b0e7-5746-4188-a5a1-a8c98c1593f7/ci-fast-gate-20261210-202940/verdict.json


```

### Modified Files
- (No files modified / inspection only)

### Verification Status
- Stage execution failed with error: CI command failed with exit code 1
- Triggered fallback routing.