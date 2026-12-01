# Wide-Net Analysis — agent-created tickets render as one wall of text

**Task:** `8da0d787-ec39-4f18-98e1-265e97e13721` (bug report: "despite best efforts the create-new-tickets skill is still making ugly tickets")
**Stage:** investigatory only — possible causes with pros/cons and references. No solutions proposed.
**Inputs:** `SURVEY.md` (same folder), screenshot `assets/image.png`, live KainBain API (`http://localhost:3100`), repo source under the runner worktree, task-store snapshots under `docs/tasks/683f0bfd-9132-41e1-b468-2cb8c428e08c/raw/`.

---

## 1. What the bug report and survey establish

- Symptom (survey q1/q5, screenshot): the **Task detail → Description tab** of agent-created tickets (example **KB-6FAD**) shows one long paragraph. Newlines appear stripped; headers, bullets, code blocks, tables and mermaid are missing or not rendered. Title also overflows (q5).
- Reporter (q2): created by an **agent via the creating-new-tickets skill**; happens **"most of the time"** (q8).
- Reporter hypothesis (q6): `POST /tasks` storage strips/collapses newlines, possibly because the API request encoding strips markdown.
- Must-have formatting (q9): headers, lists, fenced code, tables, mermaid, images/attachments, inline formatting.
- Not yet checked (q7): whether the agent's draft file was already flat.

## 2. Evidence base gathered

### 2.1 Live API (queried 2026-12-01 ~01:53 UTC)

- `GET /tasks` → 79 tasks with a goal. Newline distribution of stored `goal`:
  - **15 goals have 0 newlines** (all 800–2000 chars — single-line prose, e.g. `3232f6c6…`, `64fb8fbb…`, `b31cab50…`)
  - 16 goals have 1–5 newlines; 47 have 6–20; only 1 has >20.
  - 47/79 contain a `#`-header line; only **11/79 contain a bullet list**; 0 contain a mermaid fence in this sample.
- **KB-6FAD = `6fadd7c4-1ee4-42cd-a08f-0675b6a31868`** (`formatTaskKey` takes the first 4 alnum chars of the id, `frontend/src/components/tasks/taskFormatters.js:169-174`):
  - stored `goal`: **6 newlines, 1851 chars, prose** (starts `Show hidden-task-files hint on docs-only reviews instead of a bare blank (hint only, no toggle)\nSource: parent bug task 278cd8c8 …` — no `#` headers, no bullets).
  - `body === goal` (true) — storage is internally consistent.
  - History: created 2026-11-30T17:38:23Z, placed in stage `Idea`.
- **Parent task `278cd8c8-6d84-44df-b63d-9363b07d933f`** ("PR view is just showing as blank for all MRs") created KB-6FAD and 4 sibling tickets at 17:38 via `python3` heredoc scripts doing `urllib.request.Request(KB+"/tasks", data=json.dumps(body).encode(), …, method="POST")` (its `# Log Entries`, entries ~485–492). The **curated prompt stored on that task contains the injected skill text — and it is an OLD version** of `creating-new-tickets` (see Cause 1): section `## 3. Create the ticket` with `"goal": "<one-paragraph description of the work>"`, no draft step, no markdown template, no mermaid example.
- Workflow config for the live `kainbain` project (`GET /projects/0fd41821-…/workflows`): stages `wf-audit-e09c23 / "4 Ticket agent"` and `wf-bug-analysis-599cdd / "stage-… Create tickets agent"` attach `{"name":"creating-new-tickets","mode":"direct", …}` — so the skill **is** injected in direct mode for ticket-creating stages.

### 2.2 On-disk skill versions (version skew)

- Repo (this worktree) `skills/creating-new-tickets/SKILL.md`: `lastUpdated: 2026-11-14`, **two-stage draft-then-send flow**, explicit markdown template with headers/lists/mermaid, and `goal` must equal the draft file byte-for-byte.
- **Live project overlay `/home/server/projects/kainbain/skills/creating-new-tickets/SKILL.md`: `lastUpdated: 2026-09-12`** — old version: "Everything happens over the KainBain HTTP API — no filesystem or shell work is required", `## 3. Create the ticket`, `"goal": "<one-paragraph description of the work>"` (line 50), no markdown template.
- `api/skills/skillsRegistry.js` `loadSkill` (≈lines 539-580) **prefers the project overlay** (`projectSkillsDir = <projectCwd>/skills`) over the global library — so agents on the `kainbain` project receive the 2026-09-12 text. This matches the prompt stored on parent task `278cd8c8` byte-for-byte in structure.

### 2.3 Server-side create path (does `POST /tasks` strip newlines?)

- `api/work/taskWorkRoutes.js:124-149` (`resolveTaskContext`): `taskGoal = goal || title`; comment at 137-145: "The goal rides through byte-identical on purpose … create never trims or re-wraps". Only the **title** is cleaned via `resolveTaskTitleAndGoal`.
- `api/work/taskIdentity.js`: `_sanitizeTaskTitle` (line 11-20) collapses `[\r\n]+` → space **but is applied to `title` only**; `resolveTaskTitleAndGoal` (line ~78-88) returns `goal` verbatim. `deriveTaskTitleFromGoal` (line ~40-62) takes the first line for the title only.
- `api/work/taskLifecycle.js` `createTask` (line 209+): "The goal is stored byte-identical … title is the goal's first line."
- Persistence round-trip: `api/work/taskPersistence.js` writes `# Goal\n\n<goal>` into `task.md` (lines ~129-156) and parses it back with fence-aware `extractGoalSection` (lines 721-749), which preserves interior newlines (only edge-trim). Live API confirms: KB-6FAD goal retains its 6 newlines and `body==goal`.
- `PATCH /tasks/:id` (`taskWorkRoutes.js:478-540`): **does** mutate — `updates.title = _sanitizeTaskTitle(request.body.title)` (line 486, collapses all newlines in the *title* field) and `nextGoal = request.body.goal.trim()` (line 493, edge-trim only, interior newlines kept). The UI auto-save sends `{ title: val, goal: val }` (`frontend/src/hooks/useTaskGoalDraft.js` `persistGoal`, line ~63-66), so every UI save flattens the *title* but not the *goal*.
- Attachment ingest (`api/work/taskAssets.js` `ingestOutOfTaskRefs`, line 1122+) only rewrites markdown **link destinations** (`rewriteRefsToAssets`) when out-of-task refs exist; it does not touch newlines.

### 2.4 Frontend Description-tab rendering

- The Description tab is `TaskGoalSection.jsx` → preview mode renders `<MarkdownViewer content={title} …>` where the parent feeds `task.goal ?? task.title` (`frontend/src/hooks/useTaskGoalDraft.js:47` `serverGoal = task?.goal ?? task?.title ?? ''`).
- `MarkdownViewer` does render real markdown — headings, lists, tables, fenced code, mermaid (tests: `frontend/src/components/common/MarkdownViewer.mermaid.test.jsx`, `MarkdownViewer.spans.test.jsx`).
- **But** the block parser `frontend/src/components/common/markdownSections.js` `parseMarkdownBlocks` accumulates a paragraph from consecutive non-blank lines and emits `text: paragraphLines.join(' ')` (line ~636) — i.e. **soft line breaks (single `\n`) inside a paragraph are collapsed to spaces at render time**. Only blank-line-separated blocks, or lines starting with `#`, `- `, `1. `, `>`, `|…|`, or fences, become distinct blocks.
- Consequence: KB-6FAD's stored goal (6 newlines, but no blank-line structure and no markdown markers) renders as exactly the wall of text in the screenshot — **even though storage preserved every newline**.

### 2.5 Historical snapshots

- `docs/tasks/683f0bfd-9132-41e1-b468-2cb8c428e08c/raw/**/*.json` (330 API snapshots): of ~324 goal-bearing tasks, **~100 have `goal` with 0 newlines** (800–2000 chars, prose starting e.g. `PROBLEM: …`), ~212 have ≤20 newlines, only 4 have >20. Same pattern as the live API — chronic, not one-off.

---

## 3. Possible causes (investigatory, with pros/cons)

### Cause A — The skill the agents actually receive is the old "one-paragraph goal" version (project-overlay skill skew)

**What:** `loadSkill` prefers `<projectCwd>/skills/creating-new-tickets/SKILL.md`, which in the live `kainbain` project is still the 2026-09-12 version instructing `"goal": "<one-paragraph description of the work>"` and "no filesystem work required". The repo's 2026-11-14 rewrite (draft-as-markdown-file, mermaid template, byte-for-byte goal) has apparently not reached the project overlay the runners' prompts are built from.

**Pros:**
- Directly explains the dominant stored-data shape: 15/79 live goals (and ~100/324 snapshot goals) are single-line prose — exactly what "one-paragraph description" produces.
- Explains survey q8 "most of the time": every agent on that project gets the same old instruction.
- Hard proof the old text reaches agents: the curated prompt stored on parent task `278cd8c8…` contains the old `## 3. Create the ticket` / one-paragraph wording verbatim, and the KB-6FAD goal it produced is prose.
- Explains why the reporter *feels* newlines are stripped: the instruction tells agents not to use them.

**Cons:**
- The repo copy is already fixed, so if this is the whole story the remaining bug is a deploy/sync lag of the overlay — needs confirming where `projectSkillsDir` points in the serving container (`/app` cwd, `KAINBAIN_PROJECTS_HOST=/home/server/projects`).
- Does not explain the 47/79 goals that *do* have headers — other creation paths (humans, other stages, newer skill rollouts) write markdown fine, so the skill text alone can't be the only variable.
- Does not explain the *rendering* side (see Cause B).

**References:** `/home/server/projects/kainbain/skills/creating-new-tickets/SKILL.md` (lastUpdated 2026-09-12, line 42/50) vs repo `skills/creating-new-tickets/SKILL.md` (lastUpdated 2026-11-14); `api/skills/skillsRegistry.js` `loadSkill`/`listSkills` overlay preference (~lines 468-580); `GET /tasks/278cd8c8-…` `.prompt` containing the old skill; live `GET /tasks` goal-newline stats; `docs/tasks/683f0bfd…/raw/**/*.json`.

### Cause B — The Description-tab renderer collapses soft newlines, so even stored multi-line prose looks flat

**What:** `parseMarkdownBlocks` in `frontend/src/components/common/markdownSections.js` (~line 617-641) joins all consecutive paragraph lines with a single space (`paragraphLines.join(' ')`). A goal whose author used single `\n` between sentences (no blank lines, no `#`/`-` markers) renders as one paragraph — the exact "wall of text" in `assets/image.png` — even though the newlines are present in storage.

**Pros:**
- Matches the screenshot precisely: KB-6FAD's stored goal has 6 newlines yet renders as one paragraph; `body==goal` proves storage is not the culprit for this ticket.
- Explains why users perceive "newlines stripped" (survey q5) even when the API returns them: `GET /tasks/6fadd7c4…` shows the newlines; the UI hides them.
- Explains "headers/mermaid missing" perception: without blank-line separation or markers, nothing becomes a header/block at all.

**Cons:**
- The renderer *does* handle real markdown (headers, lists, fences, mermaid tests exist), so this alone cannot explain tickets that are flat **in storage** (the 15 nl=0 goals). It's an amplifier of Cause A/D, not the root cause of missing markdown.
- Behavior is CommonMark-consistent (soft breaks render as spaces); "fixing" it would be a product decision, not obviously a bug.

**References:** `frontend/src/components/common/markdownSections.js:617-641` (`join(' ')`); `frontend/src/components/common/MarkdownViewer.jsx` + `MarkdownViewer.mermaid.test.jsx`; `frontend/src/components/tasks/TaskGoalSection.jsx` (preview → `MarkdownViewer`); `frontend/src/hooks/useTaskGoalDraft.js:47`; live `GET /tasks/6fadd7c4-1ee4-42cd-a08f-0675b6a31868` (goal nl=6, body==goal); screenshot `assets/image.png`.

### Cause C — Server-side newline handling on write paths (partially real for `title`, ruled out for `goal` on create)

**What:** The survey's q6 hypothesis is that `POST /tasks` strips newlines. Investigation shows the create path preserves `goal` byte-identically (`taskWorkRoutes.js:124-149`, `taskLifecycle.js createTask`, `taskPersistence.js extractGoalSection`, live API nl>0 goals). **However**, there are two real newline-collapsing spots on the server, both on the `title` field, plus one edge-trim on `goal` in PATCH:
1. `_sanitizeTaskTitle` (`api/work/taskIdentity.js:14`) replaces `[\r\n]+` with a space — applied to `title` on create (`resolveTaskTitleAndGoal`), on PATCH (`taskWorkRoutes.js:486`), and in `updateTask` (`taskLifecycle.js:505`). Since the UI auto-save PATCHes the full markdown as `title` too (`useTaskGoalDraft.js persistGoal` sends `{title: val, goal: val}`), the stored **title is always a flattened single line** — this is why titles/cards overflow or look truncated (survey q5 "Title truncated or overflowing") while the goal keeps its newlines.
2. `PATCH /tasks/:id` edge-trims the goal (`taskWorkRoutes.js:493`, `request.body.goal.trim()`), so a PATCH round-trip is not byte-identical at the edges (the skill text even documents this).
3. If any client creates a task with **only `title`** (no `goal`), `taskGoal = goal || title` (`taskWorkRoutes.js:125`) makes the whole goal a single line.

**Pros:**
- Explains the title symptom and any title-only creations; the `_sanitizeTaskTitle` newline collapse is unambiguous code.
- Gives a concrete reason the reporter suspected the API: PATCH *does* mutate the payload (unlike create).

**Cons:**
- Does **not** flatten `goal` on create — live data proves goals with newlines survive (`body==goal`, nl=6 on KB-6FAD), so "POST /tasks storage strips newlines" is essentially ruled out for the goal field.
- Attachment ingest (`ingestOutOfTaskRefs`) only rewrites link destinations, not newlines.

**References:** `api/work/taskWorkRoutes.js:124-149, 272-360 (create), 478-540 (PATCH, esp. 486/493)`; `api/work/taskIdentity.js:11-20, 78-88`; `api/work/taskLifecycle.js:209+, 500-515`; `api/work/taskPersistence.js:129-156, 707-749`; `api/work/taskAssets.js:1099-1250`; `frontend/src/hooks/useTaskGoalDraft.js` (`persistGoal`); live API checks in §2.1.

### Cause D — Agent-side authoring of the POST body (draft step skipped / goal inlined as one line)

**What:** Agents create tickets by embedding the goal in a shell heredoc / Python `urllib` JSON body (observed in parent task `278cd8c8…` log entries ~485-492). Whatever newlines the agent puts in that string survive transport (KB-6FAD kept 6), but agents that skip the "draft a .md file first" step and inline a single-line string produce the nl=0 goals (15/79 live, ~100/324 snapshots). The old skill (Cause A) actively tells them to do exactly this; the new skill's draft-file step is the designed defense, and survey q7 (draft never checked) means we can't yet tell which side of the draft the flattening happens on for each ticket.

**Pros:**
- Explains the bimodal population (nl=0 prose vs structured goals) better than any server-side cause: transport provably preserves newlines, so flat goals were flat when sent.
- Actionable evidence exists: per-task `# Log Entries` show the exact heredoc/POST the agent ran; `docs/tasks/*/drafts/*.md` (when the new skill ran) can be compared byte-for-byte with the stored goal.

**Cons:**
- Mostly a downstream symptom of Cause A (old instruction) rather than an independent root cause.
- Runner session transcripts for older tasks are on the runner host / pruned, so the exact sent body is not always recoverable (log entries cap at 500, `KAINBAIN_LOG_ENTRIES_MAX_COUNT`).

**References:** `docs/tasks/…/683f0bfd…` raw snapshots stats; parent task `278cd8c8…` `# Log Entries` (python heredoc POSTs at 2026-11-30T17:38); live `GET /tasks/6fadd7c4…` (goal nl=6 — transport preserved); `skills/creating-new-tickets/SKILL.md` Stage 1/Stage 2 contract; SURVEY.md q7.

### Cause E — Skill injection can silently drop or downgrade the skill (size cap / option mode)

**What:** `buildSkillsPromptSections` (`api/skills/skillInjection.js:255-365`) caps total injected skill text at **16000 chars**; skills that don't fit are omitted with only a `- [skill <name> omitted: size cap]` marker. The *new* `creating-new-tickets` SKILL.md is ~11.7 KB, so any other direct skill attached earlier on the same stage can push it over the cap. Separately, a stage can attach the skill with `mode: "option"`, in which case the prompt gets only a manifest entry with a file path (`buildOptionManifestEntry`) and the agent must choose to read the file.

**Pros:**
- Explains intermittency across stages/agents ("depends on agent, stage or ticket", survey q8 alternative) — a stage with many/large direct skills would lose the markdown instructions entirely.
- The mechanism is real code with a visible-but-easy-to-miss marker.

**Cons:**
- For the KB-6FAD chain this did **not** happen: live workflow shows `mode: "direct"` and the stored prompt on `278cd8c8…` contains the full skill (old version). So Cause E is not the explanation for the observed tickets; it's a plausible contributor elsewhere.
- No direct evidence yet of a size-cap omission for this skill in any stored prompt (would need scanning `GET /tasks/*` `.prompt` for the `# Skill Budget` marker).

**References:** `api/skills/skillInjection.js:255-365` (cap default 16000, omission marker ~line 361, `buildOptionManifestEntry` ~line 216-236); live workflow `wf-audit-e09c23` stage `4 Ticket agent` skills attachment; `skills/creating-new-tickets/KB_config.json` (`defaults.mode: "direct"`).

---

## 4. Hypotheses examined and largely ruled out

- **"POST /tasks strips/collapses newlines from `goal`" (survey q6):** create path is byte-preserving end-to-end (route → store → `task.md` → fence-aware re-parse), and live goals retain newlines with `body==goal`. Only `title` is collapsed (`_sanitizeTaskTitle`), and PATCH edge-trims `goal`. See Cause C.
- **"The Description tab doesn't render markdown at all":** false — `MarkdownViewer` renders headers/lists/tables/fences/mermaid (dedicated tests); the wall-of-text look comes from paragraph soft-break collapsing (Cause B) plus prose-authored goals (Causes A/D).
- **"task.md round-trip flattens the goal":** `extractGoalSection` is fence-aware and only edge-trims; KB-6FAD's on-disk goal matches the API. Edge case worth noting: a goal containing a literal top-level `# History`-style line outside a fence would truncate the goal on re-parse — not observed in the wild here.
- **"Attachment ingest rewrites the whole goal":** `ingestOutOfTaskRefs` only replaces link destinations when out-of-task refs resolve; newlines untouched.

## 5. What to check next (evidence still missing)

1. Dump `.prompt` across `GET /tasks/*` and count how many contain the **new** vs **old** skill text, and how many contain the `# Skill Budget` omission marker (tests Causes A vs E per stage).
2. For a sample of nl=0 goals, pull the creating task's `# Log Entries` / runner transcript to see whether a `drafts/*.md` file existed and whether its bytes match the stored goal (answers survey q7; tests Cause D).
3. Confirm in the serving container which `projectSkillsDir`/`skillsDir` resolve to (`/app/skills` vs `/home/server/projects/kainbain/skills`) to pin down why the overlay is stale (Cause A).
4. Decide whether the renderer's soft-break collapsing (Cause B) is intended; if tickets are authored with single newlines, the UI will always show a wall even with perfect storage.
