# RESPONSE — follow-up solutions for ugly agent-created tickets

**Parent task:** `8da0d787-ec39-4f18-98e1-265e97e13721`
**Symptom:** agent-created tickets (exemplar KB-6FAD, see `assets/image.png`) render in the Task detail Description tab as one wall of text — no headers, bullets, code blocks, tables, or mermaid.
**Evidence base:** [WIDE_NET_ANALYSIS.md](./WIDE_NET_ANALYSIS.md), [SURVEY.md](./SURVEY.md), replication guides [REPLICATION_INDEX.md](./REPLICATION_INDEX.md) (Causes A–E).
**User requirement:** tickets must read like standard markdown documents with headers, bullets, and mermaid where useful.

## Verdict on the five candidate causes

| Cause | Verdict | Why |
|---|---|---|
| A — stale project-overlay skill (2026-09-12 "one-paragraph goal") | **Primary root cause. Fix first.** | Old text proven in the stored prompt on parent task `278cd8c8`; explains the nl=0 prose population (15/79 live). Repo copy (2026-11-14) already fixed but never reached agents. |
| B — renderer collapses soft breaks (`paragraphLines.join(' ')`) | **Real amplifier. Fix alongside A.** | KB-6FAD kept 6 newlines in storage (`body==goal`) yet renders flat. Any single-`\n` prose will always look like a wall even with perfect storage. Needs a product decision, not a silent tweak. |
| C — server strips newlines on `POST /tasks` (user hypothesis) | **Ruled out for `goal`; small real issue for `title` only.** | Create path is byte-identical for `goal` (`taskWorkRoutes.js:125`, `taskIdentity.js`, `taskPersistence.js`); only `title` is flattened (`_sanitizeTaskTitle`) and `PATCH` edge-trims `goal`. No storage fix needed; needs a regression test so the hypothesis stays dead. |
| D — agent inlines one-line goal, skips draft step | **Downstream symptom of A. Enforce, don't chase per-ticket.** | Transport provably preserves newlines, so flat goals were flat when sent. Fix the instruction (A) + add a cheap draft-vs-goal contract check rather than forensics on every ticket. |
| E — skill dropped by 16k cap / `mode:"option"` | **Not the KB-6FAD cause; guard-rail only.** | Chain shows `mode:"direct"` with full skill in prompt and no omission marker. Worth a config audit + test because the new ~11.7 KB skill leaves little headroom, but not a fix for this bug. |

**Bottom line:** do A + B. Add C's regression test and E's audit as cheap guards. Handle D through A's enforcement, not per-ticket forensics.

## How to confirm the bug before/after (applies to all solutions)

1. **Storage check (read-only, safe on prod):** `GET /tasks/6fadd7c4-1ee4-42cd-a08f-0675b6a31868` → record `goal.count('\n')`, `has-header`, `has-bullet`, `has-mermaid-fence`, `body==goal`. Pre-fix baseline: 6 newlines, no headers/bullets, `body==goal: true`.
2. **Prompt check (read-only):** `GET /tasks/278cd8c8-6d84-44df-b63d-9363b07d933f` → `.prompt` contains `"goal": "<one-paragraph description of the work>"` (old skill) vs draft-then-send + mermaid template (new skill).
3. **Population check (read-only):** `GET /tasks` → count goals with 0 newlines (baseline ~15/79). Re-run after fix on newly created tickets only — old tickets will not change.
4. **Render check (local, no prod):** feed the stored KB-6FAD goal through `parseMarkdownBlocks` (`frontend/src/components/common/markdownSections.js`) → pre-fix yields one paragraph block.
5. **After-fix acceptance:** create 2 throwaway tickets on **dev/scratch** (never prod) with headers, bullets, a fenced code block, and a mermaid fence → `GET` returns bytes identical → Description tab shows distinct headings, list, code, and rendered mermaid diagram.

---

## S1 — Sync the live skill overlay to the 2026-11-14 rewrite (fixes Cause A)

**Why first:** this is the root cause; every other solution treats symptoms while agents still receive "one-paragraph goal".
**Scope:** deploy/sync only — no skill rewording in this solution.

- Confirm which `projectSkillsDir` the serving backend resolves (`api/skills/skillsRegistry.js` `loadSkill` overlay preference) and why `/home/server/projects/kainbain/skills/creating-new-tickets/SKILL.md` (`lastUpdated: 2026-09-12`) is stale vs repo `skills/creating-new-tickets/SKILL.md` (`lastUpdated: 2026-11-14`).
- Sync via the normal skill release path (never hand-edit the prod overlay).
- Add a permanent freshness guard: a test that reads the *serving* skill text and asserts it contains the draft-then-send step + mermaid template and does NOT contain `one-paragraph description of the work` (sketch in `REPLICATION_CAUSE_A_skill-skew.md` §2).

**Confirm:** re-run prompt check (item 2 above) on the next agent-created ticket — prompt must contain the new skill text; population check (item 3) on new tickets trends away from nl=0.
**Parallel:** blocks S4 (S4's contract test assumes the new skill is live). Independent of S2, S3, S5.
**Permission:** inspecting/restarting the serving container and any prod overlay change need explicit user permission; file diff + `GET` checks do not.

## S2 — Decide and fix the Description-tab soft-break rendering (fixes Cause B)

**Why:** even byte-perfect markdown storage renders as a wall when authors use single `\n` without blank lines or markers. S1 fixes future authorship; S2 fixes readability of everything already stored plus any terse agent prose.
**Product decision required (pick one before coding):**

- (a) Keep CommonMark soft-break collapsing and rely on S1/S4 to force blank-line-separated markdown; or
- (b) Preserve single newlines in ticket rendering only (e.g. render soft breaks as `<br/>` inside `TaskGoalSection.jsx` preview / `MarkdownViewer` ticket path), leaving general markdown behaviour unchanged.

**Scope:** `frontend/src/components/common/markdownSections.js` (`parseMarkdownBlocks` `paragraphLines.join(' ')`), `MarkdownViewer`, `TaskGoalSection.jsx` preview path. Ticket-only change preferred; do not alter global markdown semantics under option (a).

**Confirm:** render check (item 4) + visual check on dev with the KB-6FAD goal string vs a real markdown sample (procedure in `REPLICATION_CAUSE_B_renderer-soft-break.md` §1). Pin behaviour with the parser unit tests sketched there.
**Parallel:** fully independent of S1/S3/S4/S5 — can run concurrently. If (b) is chosen, note it softens the urgency of S4 but does not replace it.
**Permission:** none — local unit test + dev render only; do not re-save prod tickets to "test" formatting.

## S3 — Pin the server newline contract with regression tests (closes Cause C)

**Why:** the user's stated hypothesis ("API strips newlines") is already disproven for `goal` but will recur every incident unless pinned. The real `title`-only collapsing (`_sanitizeTaskTitle`, `taskWorkRoutes.js:486`, `taskLifecycle.js:505`) and `PATCH` goal edge-trim (`taskWorkRoutes.js:493`) also need documenting so nobody "fixes" them into a bug.
**Scope (tests + comment only, no behaviour change):**

- `resolveTaskTitleAndGoal` returns `goal` verbatim incl. headers/mermaid fences; `_sanitizeTaskTitle` collapses `title` newlines (existing behaviour, assert it).
- API-level: `POST` a mermaid-bearing goal to a test store → `GET` byte-identical; `PATCH` with surrounding blank lines → only edges trimmed.
- One-line comment at `taskWorkRoutes.js:124-149` restating "goal rides through byte-identical; title is the flattened line" so the next reader doesn't re-litigate q6.

**Confirm:** tests fail if anyone introduces goal collapsing; manual throwaway `POST`/`PATCH` round-trip on **dev only** (`REPLICATION_CAUSE_C_server-newlines.md` §1B).
**Parallel:** fully independent of S1/S2/S4/S5.
**Permission:** `GET` checks safe; any `POST`/`PATCH` on prod needs explicit permission — use dev.

## S4 — Enforce draft-file-then-send on ticket-creating stages (fixes Cause D systemically)

**Why:** transport preserves newlines, so flat tickets were authored flat. Per-ticket log forensics doesn't scale; enforce the new skill's existing contract instead. **Blocked by S1** — the contract only exists in the new skill text.
**Scope:**

- Audit ticket-creating stages (`wf-audit-e09c23`, `wf-bug-analysis-599cdd`, any stage matching `/ticket/i`) to confirm they attach `creating-new-tickets` in `mode:"direct"` with the new text.
- Add a lightweight ongoing check: for tickets with provenance `creating-new-tickets@2026-11-14`, assert a `drafts/*.md` exists and its bytes equal the stored `goal` (modulo documented `PATCH` edge-trim); and/or assert the agent's `POST` body was built by reading the draft file rather than an inline literal (sketches in `REPLICATION_CAUSE_D_agent-authoring.md` §2).
- Leave historical nl=0 tickets alone (no mass rewrite); optionally re-render-only via S2.

**Confirm:** on the next scratch-project agent run (scratch project, 1–2 tickets with headers/bullets/mermaid): `cmp` draft bytes vs `POST` body (session transcript) vs `GET` goal — all three identical. Runbook in `REPLICATION_CAUSE_D_agent-authoring.md` §3.
**Parallel:** blocked by S1; independent of S2/S3/S5 once S1 lands.
**Permission:** live agent re-runs and any prod-stage attachment change need explicit user permission; forensic `GET`/file reads do not.

## S5 — Audit skill-injection headroom and attachment modes (guard against Cause E)

**Why:** the new skill is ~11.7 KB against a 16k total cap (`skillInjection.js:255-365`), leaving ~4 KB headroom — one large co-attached direct skill can silently omit it, reproducing "ugly tickets" intermittently on specific stages. Not the current bug (no omission marker in the KB-6FAD chain), so guard-rail only.
**Scope (audit + tests, no prod config change in this solution):**

- Scan stored `.prompt`s for `# Skill Budget` / `omitted: size cap` markers for `creating-new-tickets` (procedure in `REPLICATION_CAUSE_E_skill-injection-cap.md` §1).
- Verify every `/ticket/i` stage uses `mode:"direct"` (not `"option"` manifest-only).
- Add the two pinned tests from the Cause E guide: ticket skill survives alongside the stage's other real-sized direct skills; `option`-mode manifest entry stays readable. If headroom is tight, file a follow-up (split stages or raise cap) — do not change the cap here.

**Confirm:** prompt scan shows zero omission markers; unit test fails if a future skill addition pushes the ticket skill over budget.
**Parallel:** fully independent of S1–S4 (read-only audit + unit tests).
**Permission:** scanning prompts/configs safe; changing stage attachments or the 16k cap needs explicit permission — out of scope here.

## Suggested execution order

1. **Start in parallel now:** S1 (investigate sync path; deploy step waits for approval), S2 (product decision + local fix), S3 (tests), S5 (audit + tests).
2. **Then:** S4 once S1's new skill text is confirmed live.
3. **Acceptance gate:** the five checks under "How to confirm the bug" pass on dev/scratch tickets; population check trends clean on new tickets; no prod ticket mutated during verification.
