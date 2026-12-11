# Upgrade-safety review — hidden-task-files hint

Task `6fadd7c4-1ee4-42cd-a08f-0675b6a31868` — stage prompt: "make sure the
current change as implemented wont cause existing installs to break on
update; if it would break, fail the stage (do not fix)". Scope of review is
the branch diff `main...HEAD` (docs-only stage: this file is the only
output; no source files were touched by this stage).

## Branch diff under review (non-docs files)

- `frontend/src/components/tasks/TaskReviewPage.jsx` — extracts the
  `filteredTaskFilesCount > 0` empty-state branch into
  `HiddenTaskFilesHint` + `resolveHiddenTaskFilesCount`; both empty-state
  branches now share the safe count. No API, routing, or state-shape change.
- `frontend/src/components/tasks/HiddenTaskFilesHint.jsx` (new) — one
  `<p>` hint line, `null` when count is not positive finite.
- `frontend/src/components/tasks/resolveHiddenTaskFilesCount.js` (new) —
  normaliser: missing / boolean / NaN / Infinity / negative / non-numeric
  resolve to `0`; numeric strings accepted, fractions floored.
- Tests: `HiddenTaskFilesHint.test.jsx`, `resolveHiddenTaskFilesCount.test.js`,
  `TaskReviewPage.test.jsx` (covers `files: []`, count 2, populated reports;
  malformed `'many'`; files-present; no-count controls).
- `frontend/package.json` / `frontend/package-lock.json` — `react-router
  ^7.18.4 → ^7.18.5` (lock resolves 7.18.7), `http(s)` minimatch
  `11.0.4 → 11.0.10` dedup, `cross-spawn 7.0.6 → 7.1.2`, `ws 8.22.0 → 8.23.1`,
  `@isaacs/nonrecursive-glob-match 1.0.3 → 1.1.0`. All within the same
  majors.
- `api/package.json` / `api/package-lock.json` — same patch/minor overrides
  (`minimatch ^11.0.8`, `cross-spawn ^7.1.0`, `ws ^8.23.0`,
  `@fastify/websocket 11.3.3 → 11.3.8`). No `api/*.js` change.
- `DEPRECATIONS.md`, `scripts/dep-audit-allowlist.json` — happy-dom
  `#1243084` exception removed (no current finding references it; frontend
  still pins `happy-dom 21.0.4`). Audit metadata only.

## Verdict: PASS — no update break found

| Vector | Finding |
|---|---|
| API contract | No change. `filteredTaskFilesCount` is already emitted by `api/reviewAssembly.js:231,271,511` on all payload paths (pre-existing on `main`, where `TaskReviewPage` already read it). New frontend only re-reads that field. `frontend/version.json` (`>=1.0.0 <2.0.0`) and `api/version.json` unchanged — asymmetric updates stay compatible. |
| Old backend / old payload | Safe. Caller uses `data?.filteredTaskFilesCount`; resolver maps `undefined`/`null`/missing to `0`, so the page shows the unchanged generic "Nothing to review yet" copy. Unit + page tests cover `undefined`, `null`, `0`, `-2`, `'many'`, `NaN`, `Infinity`, `true`, `{}` → `0`, and the no-count control. New code is strictly more defensive than the old `data.filteredTaskFilesCount > 0` (which dereferenced `data` directly). |
| New frontend / old frontend data | No persisted format written by this change. `usePersistentState('kainbain:review:activeTab', …)` key/values unchanged. No `localStorage`, DB, or file-schema write; rollback is `git revert` of the `TaskReviewPage` copy with no data repair. |
| DB / migrations | None. `git diff main...HEAD -- 'api/*.js' 'api/**/*.js'` is empty; `shared/`/`runner/` untouched; `scripts/migrate-*` untouched. No schema, index, or seed change for installs to migrate on update. |
| Config / env / deploy | None. `.env.example`, `frontend/.env.example`, `docker-compose*.yml`, `Dockerfile`, `frontend/Dockerfile`, `deploy.sh`, `startRunner.sh`, `frontend/nginx.conf` unchanged. No new `KAINBAIN_*` var, port, path, or required config. `frontend/nginx.conf` `/assets/` immutable caching is safe: Vite hashed filenames flip to a new hash on rebuild, old HTML never pins stale JS. |
| Dependencies / runtime | No major bump, no engine change. `engines` stays `^20.19.0 \|\| >=22.12.0` in root/frontend/api; `.nvmrc`/`.node-version` stay `24`; Docker base stays `node:24-alpine`. Lockfile deltas are patch/minor within existing majors (verified `frontend` + `api` lock diffs). New code uses only `Number.isFinite` / `Math.floor` / optional chaining already used across the app. |
| Build / CI gates (update path) | Verified live this stage: `npm run test --prefix frontend -- TaskReviewPage|resolveHiddenTaskFilesCount|HiddenTaskFilesHint` → **65 passed (3 files)**; `npm run build --prefix frontend` → **built in ~5s, ok**; `npm run lint --prefix frontend` → **0 errors** (222 pre-existing warnings, none in new files); `check-duplicate-settings` pass; `check-one-function-per-file` pass (907 files). `npm ci` path in `Dockerfile`/`deploy.sh` installs the same patched locks cleanly. |
| CHANGELOG / version docs | Per `CHANGELOG.md` update discipline, ordinary PRs need no curated entry. No `version.json`, `CHANGELOG.md`, or `README` install-step change required. |

## Evidence commands run this stage

- `git diff --stat main...HEAD`, `git diff --name-status main...HEAD` —
  confirm only frontend hint + patch overrides + docs changed.
- `git diff main...HEAD -- 'api/*.js' / shared / .env / Dockerfile /
  docker-compose / deploy.sh / version.json` — empty (no contract, schema,
  config, or deploy change).
- `grep filteredTaskFilesCount api/reviewAssembly.js` — backend emits the
  field pre-existing; no new requirement.
- Frontend vitest (65 passed), frontend build (ok), lint (0 errors),
  duplicate-settings + one-function-per-file gates (pass) — commands above.

No blocking update-break vector was found, so the stage passes as-is.
