# Replication guides — ugly agent tickets (index)

**Parent task:** `8da0d787-ec39-4f18-98e1-265e97e13721`
**Source analysis:** [WIDE_NET_ANALYSIS.md](./WIDE_NET_ANALYSIS.md)
**Survey:** [SURVEY.md](./SURVEY.md)
**Screenshot:** `assets/image.png` (KB-6FAD Description tab = one wall of text)

This index maps each cause in `WIDE_NET_ANALYSIS.md` (§3, Causes A–E) to a
standalone replication/test guide. Each guide states up front whether it is
**safe + local** (read-only API/file checks, throwaway tasks, unit tests) or
**needs explicit user permission** (real agent invocation, prod writes,
serving-container inspection).

## Guide files in this folder

| Cause | File | Replicable locally? | Touches prod / agents? |
|---|---|---|---|
| A — stale project-overlay skill (`2026-09-12` "one-paragraph goal") | [REPLICATION_CAUSE_A_skill-skew.md](./REPLICATION_CAUSE_A_skill-skew.md) | Yes — file diff + read-only `GET` prompt check | Inspecting serving container needs permission |
| B — renderer collapses soft breaks (`paragraphLines.join(' ')`) | [REPLICATION_CAUSE_B_renderer-soft-break.md](./REPLICATION_CAUSE_B_renderer-soft-break.md) | Yes — frontend unit test + local render | No prod touch |
| C — server newline handling (`title` collapse vs `goal` byte-identical) | [REPLICATION_CAUSE_C_server-newlines.md](./REPLICATION_CAUSE_C_server-newlines.md) | Yes — throwaway `POST`/`PATCH` on dev, or read-only `GET` on prod | Throwaway `POST` on prod needs permission |
| D — agent inlines a one-line goal (draft step skipped) | [REPLICATION_CAUSE_D_agent-authoring.md](./REPLICATION_CAUSE_D_agent-authoring.md) | Partially — `task.md` + log forensics are local | Re-running a ticket agent needs permission |
| E — skill omitted by 16k size cap / `mode:"option"` | [REPLICATION_CAUSE_E_skill-injection-cap.md](./REPLICATION_CAUSE_E_skill-injection-cap.md) | Yes — config scan + unit check of `buildSkillsPromptSections` | Live prompt scan is read-only; changing stages needs permission |

## Golden reproduction (the KB-6FAD chain, read-only)

All five guides reference this chain; every step below is a read, no writes:

1. `GET /tasks/6fadd7c4-1ee4-42cd-a08f-0675b6a31868` → note `goal` has 6 `\n`, no `#`/bullets, `body == goal`.
2. `GET /tasks/278cd8c8-6d84-44df-b63d-9363b07d933f` → `.prompt` contains old skill text (`## 3. Create the ticket`, `"goal": "<one-paragraph description of the work>"`); `# Log Entries` ~485–492 show the Python heredoc `POST /tasks`.
3. Compare `skills/creating-new-tickets/SKILL.md` (`lastUpdated: 2026-11-14`, draft-then-send + mermaid template) with the live overlay `/home/server/projects/kainbain/skills/creating-new-tickets/SKILL.md` (`lastUpdated: 2026-09-12`).
4. Render the KB-6FAD goal through `parseMarkdownBlocks` (`frontend/src/components/common/markdownSections.js`) and confirm one paragraph block.

## Permission rule (applies to every guide)

- **Safe without asking:** reading files, reading `GET` endpoints, running frontend/backend unit tests, creating throwaway tasks against a **dev** API (`localhost:3100` on a scratch project), rendering markdown locally.
- **Do NOT try without explicit user permission:** invoking a real ticket-creating agent stage, `POST`/`PATCH` against the production project, editing workflow stage skill attachments, editing or redeploying the project-overlay skill, inspecting/restarting the serving container.
- Each guide marks its dangerous steps with `> ⚠️ NEEDS PERMISSION` so a reader can stop before that line.
