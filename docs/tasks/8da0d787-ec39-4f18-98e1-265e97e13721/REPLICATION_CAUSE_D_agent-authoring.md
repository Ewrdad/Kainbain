# REPLICATION — Cause D: agent inlines a one-line goal (draft step skipped)

**WIDE_NET ref:** §2.1/§2.5 + §3 Cause D.
**Claim:** transport preserves whatever the agent sends (KB-6FAD kept its 6 newlines), so `nl=0` goals (~15/79 live, ~100/324 snapshots) were flat *when sent*: the agent skipped the new skill's "draft a `.md` file first" step and embedded a single-line string in the heredoc/`urllib` `POST` body. The old skill (Cause A) instructs exactly this; survey q7 (draft never checked) leaves per-ticket attribution open.
**Replicable forensically:** YES, read-only. **Replicable live:** NO without a real agent run — needs permission.

## 1. Safe forensic replication (no permission needed)

### Step 1 — find flat goals (read-only GET)

```bash
curl -s "http://localhost:3100/tasks" \
  | python3 -c "
import json,sys
d=json.load(sys.stdin); ts=d if isinstance(d,list) else d.get('tasks',d.get('data',[]))
flat=[(t.get('id'),(t.get('goal') or '')[:80]) for t in ts if (t.get('goal') or '').count(chr(10))==0]
print(len(flat),'flat goals'); [print(i,g.replace(chr(10),' ')) for i,g in flat[:10]]"
```

### Step 2 — trace one flat goal to its creating task's log entries

```bash
# For a flat-goal id F, find its creator via History/createdBy, then:
curl -s "http://localhost:3100/tasks/<creator-or-F>" \
  | python3 -c "
import json,sys; d=json.load(sys.stdin); print(d.get('task',d).get('taskMd','')[:0] if 'taskMd' in d else '');
import re
md=open('/dev/stdin').read() if False else ''
"
# Practical path: open docs/tasks/<creatorId>/task.md and read:
#   - '# History' (creation timestamp, stage that created it)
#   - '# Log Entries' (~485-492 style entries: python3 heredoc + urllib POST /tasks)
grep -n "urllib\|POST\|heredoc\|drafts/" docs/tasks/<creatorId>/task.md | head -20
```

Expected (per KB-6FAD chain): log shows `python3` heredoc building `json.dumps(body)` with an inline `goal` string and no preceding `drafts/*.md` write.

### Step 3 — draft-vs-goal byte comparison (when the new skill ran)

```bash
ls docs/tasks/<ticketId>/drafts/ 2>/dev/null || echo "NO drafts dir — sent directly via API (q7 third option)"
# If a draft exists:
cmp docs/tasks/<ticketId>/drafts/<name>.md <(curl -s "http://localhost:3100/tasks/<ticketId>" | python3 -c "import json,sys; print(json.load(sys.stdin).get('goal',''),end='')") \
  && echo IDENTICAL || echo DIFFERS
```

Expected under Cause D: either no draft file exists, or the draft is flat prose already.

## 2. Suggested regression tests (examples)

Contract test for the *new* skill (no agent needed — asserts the artifacts the skill requires):

```bash
# Example: every ticket created by the new flow must have a draft that is byte-identical to goal
# Pseudotest sketch:
# for each recently created ticket T with provenance 'creating-new-tickets@2026-11-14':
#   assert exists(docs/tasks/T/drafts/*.md)
#   assert file_bytes(draft) == GET /tasks/T .goal  (modulo documented PATCH edge-trim)
```

Log-shape test: assert the agent's `POST` body was built by reading the draft file (e.g. `open(draft).read()` in the heredoc) rather than an inline literal — grep the stored `# Log Entries` for the draft path.

## 3. ⚠️ NEEDS PERMISSION — live agent re-run

> ⚠️ Do not invoke a real ticket-creating agent stage to "watch what it sends" without explicit user permission. It creates real tickets in a real pipeline, consumes model budget, and (on Runner execution) runs in a per-task worktree.

If permission is granted, the runbook is:

1. Point a scratch workflow stage at the **new** skill (`mode:"direct"`, 2026-11-14 text) on a scratch project — never the prod `kainbain` project.
2. Ask for 1–2 tickets with headers, bullets, a mermaid fence.
3. During/after: capture the draft file bytes, the exact `POST` body from the session transcript (Runner worktree on the Runner host, or `.kainbain/sessions/*.jsonl` for embedded runs — see `kainbain-task-analysis` skill §3c), and `GET /tasks/<new>` goal bytes; `cmp` all three.
4. Report whether flattening happened at authorship (draft flat), transport (draft ≠ sent), or storage (sent ≠ stored — already ruled out by Cause C).
