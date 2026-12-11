<!-- KAINBAIN AUTO-GENERATED REPORT -->
# Stage Report: automated test 2

**Task:** Fix review base/destination resolution: use intended pipeline base and warn on fallback
**Stage Type:** `ci`
**Model:** `default`
**Duration:** 237.978s
**Status:** FAILED

### Summary of Changes
Execution failed: CI command failed with exit code 1

### Execution Output
```

added 117 packages, and audited 118 packages in 993ms

14 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

> kainbain@1.0.0 test
> node scripts/run-tests.mjs

Starting full project verification...
Fast-gate verdict dir: /home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612 (verdict.json + untrimmed failed-branch logs land here)
Dependencies missing for frontend (@testing-library/dom, mermaid, react, react-dom, react-router, @testing-library/jest-dom, @testing-library/react, @vitejs/plugin-react, autoprefixer, eslint, eslint-config-prettier, eslint-plugin-jsx-a11y, eslint-plugin-no-unsanitized, eslint-plugin-react, eslint-plugin-react-hooks, eslint-plugin-security, globals, happy-dom, jsdom, postcss, prettier, tailwindcss, vite, vitest) — installing (npm install --prefix frontend)...

added 534 packages, and audited 535 packages in 5s

146 packages are looking for funding
  run `npm fund` for details

1 high severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
Workspace dependencies installed (frontend).
✅ Settings duplicate check passed (43 files in 114ms)
✅ Frontend imports check passed (778 files in 386ms)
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
⏳ still running: Unit Tests (api) (30s), Unit Tests (frontend) (30s), Linting (frontend) (30s), Frontend Build (30s), Dependency Check (30s), Harness Self-Tests (30s)
⏳ still running: Unit Tests (api) (1m00s), Unit Tests (frontend) (1m00s), Linting (frontend) (1m00s), Dependency Check (1m00s), Harness Self-Tests (1m00s)
⏳ still running: Unit Tests (api) (1m30s), Unit Tests (frontend) (1m30s), Linting (frontend) (1m30s), Harness Self-Tests (1m30s)
⏳ still running: Unit Tests (api) (2m00s)
⏳ still running: Unit Tests (api) (2m30s)
⏳ still running: Unit Tests (api) (3m00s)
⏳ still running: Unit Tests (api) (3m30s)
Running Unit Tests (api)... [0;32mPASS[0m (224s)
Running Unit Tests (frontend)... [0;32mPASS[0m (224s)
Running Unit Tests (runner)... [0;32mPASS[0m (224s)
Running Linting (api)... [0;32mPASS[0m (224s)
Running Linting (frontend)... [0;32mPASS[0m (224s)
Running Frontend Build... [0;32mPASS[0m (224s)
Running Security Script Tests... [0;32mPASS[0m (224s)
Running Dependency Check... [0;32mPASS[0m (224s)
Running Dependency Audit Gate... [0;31mFAIL[0m (224s)
----------------------------------------------------------------------
Details for Dependency Audit Gate:
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/dependency-audit-gate.full.log
check-dep-audit: 1 non-allowlisted high/critical finding(s):
  - [high] dompurify@frontend range <=3.4.18 (#1251466 DOMPurify: SAFE_FOR_TEMPLATES bypass: template expressions reassemble when sanitized output is reparsed (nested <form> and orphaned end tags); #1251537 DOMPurify SAFE_FOR_TEMPLATES bypass: nested <form> makes a template expression reassemble when sanitized output is reparsed)
Fix the finding (preferred) or add a dated entry to scripts/dep-audit-allowlist.json.
----------------------------------------------------------------------
Running Proof Hygiene... [0;32mPASS[0m (224s)
Running Binary Guard... [0;32mPASS[0m (224s)
Running Harness Self-Tests... [0;32mPASS[0m (224s)
Running Container Tests... [0;32mPASS[0m (224s)
KAINBAIN_FAST_GATE_RESULT ok=false failedBranches="Dependency Audit Gate" canary=opted_out verdict="/home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/verdict.json"
Fast-gate verdict: FAILED — Dependency Audit Gate
Canary: opted out (--no-canary)
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/dependency-audit-gate.full.log
Verdict file: /home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/verdict.json

KAINBAIN_FAST_GATE_RESULT ok=false failedBranches="Dependency Audit Gate" canary=opted_out verdict="/home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/verdict.json"
Fast-gate verdict: FAILED — Dependency Audit Gate
Canary: opted out (--no-canary)
Full log: Dependency Audit Gate → /home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/dependency-audit-gate.full.log
Verdict file: /home/[REDACTED]/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/docs/tasks/9770dff2-1658-4b74-a0f5-889b41fcb30c/ci-fast-gate-20261211-162612/verdict.json


```

### Modified Files
- (No files modified / inspection only)

### Verification Status
- Stage execution failed with error: CI command failed with exit code 1
- Triggered fallback routing.