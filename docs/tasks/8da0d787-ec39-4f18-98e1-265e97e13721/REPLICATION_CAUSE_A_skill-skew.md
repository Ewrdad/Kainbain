# REPLICATION — Cause A: stale project-overlay `creating-new-tickets` skill

**WIDE_NET ref:** §2.2 + §3 Cause A.
**Claim:** agents receive the old (`2026-09-12`) skill text — `"goal": "<one-paragraph description of the work>"`, no draft step, no markdown/mermaid template — because `loadSkill` (`api/skills/skillsRegistry.js` ~539–580) prefers `<projectCwd>/skills/` over the repo copy (`skills/creating-new-tickets/SKILL.md`, `lastUpdated: 2026-11-14`).
**Replicable:** YES, read-only and safe.
**Needs permission:** only the container-path confirmation step (§4).

## 1. Safe local replication (no permission needed)

### Step 1 — diff the two skill copies

```bash
diff -u skills/creating-new-tickets/SKILL.md \
  /home/server/projects/kainbain/skills/creating-new-tickets/SKILL.md | head -80
grep -n "lastUpdated\|one-paragraph\|draft" skills/creating-new-tickets/SKILL.md
grep -n "lastUpdated\|one-paragraph\|Create the ticket" \
  /home/server/projects/kainbain/skills/creating-new-tickets/SKILL.md
```

Expected: repo copy has `lastUpdated: 2026-11-14` + "draft one `.md` file per ticket first" + mermaid template; overlay has `lastUpdated: 2026-09-12` + `"goal": "<one-paragraph description of the work>"` (line ~50) + "no filesystem work required".

### Step 2 — prove the old text reaches agents (read-only GET)

```bash
KB=http://localhost:3100
curl -s "$KB/tasks/278cd8c8-6d84-44df-b63d-9363b07d933f" \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('prompt','')[:0]); p=d.get('prompt',''); print('OLD-SKILL' if 'one-paragraph description of the work' in p else 'NEW-OR-MISSING'); print('has-draft-step:', 'draft' in p.lower())"
curl -s "$KB/tasks/6fadd7c4-1ee4-42cd-a08f-0675b6a31868" \
  | python3 -c "import json,sys; d=json.load(sys.stdin); g=d.get('goal',''); print('nl:', g.count(chr(10)), 'chars:', len(g), 'has-header:', any(l.startswith('#') for l in g.splitlines()))"
```

Expected: parent prompt contains the one-paragraph wording (matches overlay); KB-6FAD goal is prose with ~6 newlines and no headers — exactly what that instruction produces.

### Step 3 — population check (read-only)

```bash
curl -s "http://localhost:3100/tasks" \
  | python3 -c "
import json,sys
tasks=json.load(sys.stdin); ts=tasks if isinstance(tasks,list) else tasks.get('tasks',tasks.get('data',[]))
goals=[t.get('goal','') or '' for t in ts if t.get('goal')]
print('total goals:',len(goals),'nl==0:',sum(1 for g in goals if g.count(chr(10))==0))
"
```

Expected (per WIDE_NET §2.1): ~15/79 goals with 0 newlines — the "one-paragraph" population.

## 2. Suggested regression test (example, not yet committed)

Drop-in backend or script test sketch — asserts the serving skill is the new version:

```js
// Example: skills overlay freshness (pseudotest — adapt to repo harness)
import fs from 'node:fs';
const overlay = fs.readFileSync(process.env.PROJECT_SKILLS_DIR + '/creating-new-tickets/SKILL.md','utf8');
test('overlay skill requires markdown draft step', () => {
  expect(overlay).toMatch(/draft.*\.md/i);
  expect(overlay).not.toMatch(/one-paragraph description of the work/);
  expect(overlay).toMatch(/mermaid/i);
});
```

A second test should assert `loadSkill` resolution order is covered by a test that fails while the overlay is stale.

## 3. ⚠️ NEEDS PERMISSION — serving-container path confirmation

> ⚠️ Do not run without explicit user permission: inspects the live serving environment.

- Confirm which `projectSkillsDir` the serving backend resolves (`/app/skills` vs `/home/server/projects/kainbain/skills`; env `KAINBAIN_PROJECTS_HOST`), and why the 2026-11-14 repo rewrite has not synced to the overlay.
- Suggested (permission only): `cat /proc/<pid>/environ`, `ls -l <resolved-skills-dir>/creating-new-tickets/`, `GET /projects/0fd41821-…/workflows` stage skill attachments.
- Never fix by editing the overlay by hand in prod — sync/deploy it through the normal skill release path.
