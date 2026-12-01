# REPLICATION — Cause E: skill dropped by 16k size cap or `mode:"option"`

**WIDE_NET ref:** §2.1 (workflow attachments) + §3 Cause E.
**Claim:** `buildSkillsPromptSections` (`api/skills/skillInjection.js:255-365`) omits direct-mode skills past a **16000-char** total cap (marker `- [skill <name> omitted: size cap]`), and `mode:"option"` stages inject only a manifest path the agent must choose to read. Either can silently deprive the agent of the markdown instructions. For the KB-6FAD chain this did NOT happen (live workflow shows `mode:"direct"` and the stored prompt contains the full old skill), so this cause is *plausible elsewhere, not proven here*.
**Replicable:** YES — config + prompt scans and unit checks, all read-only.

## 1. Safe replication (no permission needed)

### Step 1 — check how the ticket stages attach the skill

```bash
KB=http://localhost:3100; PROJ=0fd41821-0000-0000-0000-000000000000  # replace with live project id from GET /projects
curl -s "$KB/projects/$PROJ/workflows" \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(json.dumps(d,indent=1)[:3000])"
# Look for: wf-audit-e09c23 '4 Ticket agent' and wf-bug-analysis-599cdd 'Create tickets agent'
# skills entries: {"name":"creating-new-tickets","mode":"direct"|"option", ...}
```

Expected today: `mode:"direct"`. Any stage with `mode:"option"` is a suspect for intermittency (survey q8).

### Step 2 — scan stored prompts for omission markers (read-only)

```bash
curl -s "$KB/tasks" | python3 -c "
import json,sys,urllib.request
d=json.load(sys.stdin); ts=d if isinstance(d,list) else d.get('tasks',d.get('data',[]))
print('tasks listed:',len(ts))
"  # then per task of interest:
for T in 278cd8c8-6d84-44df-b63d-9363b07d933f 6fadd7c4-1ee4-42cd-a08f-0675b6a31868; do
  echo "== $T"; curl -s "$KB/tasks/$T" | python3 -c "
import json,sys; p=json.load(sys.stdin).get('prompt',''); print('prompt chars:',len(p)); print('has-skill:', 'creating-new-tickets' in p); print('size-cap-marker:', 'omitted: size cap' in p)";
done
```

Expected: KB-6FAD chain prompts contain the skill and NO size-cap marker — consistent with "E did not fire here". A prompt containing `# Skill Budget` + the omission marker for `creating-new-tickets` would be positive evidence for E on that task.

### Step 3 — size arithmetic (no run needed)

```bash
wc -c skills/creating-new-tickets/SKILL.md   # new skill ≈ 11.7 KB — leaves ~4.3 KB headroom under the 16k cap
grep -n "16000\|omitted: size cap\|buildOptionManifestEntry" api/skills/skillInjection.js | head
```

Any co-attached direct skill(s) totalling > ~4 KB on the same stage would push the ticket skill out.

## 2. Suggested regression tests (examples)

```js
// Example: cap behaviour is pinned (adapt imports to repo harness)
import { buildSkillsPromptSections } from './api/skills/skillInjection.js';
test('ticket skill survives alongside typical stage skills', () => {
  const sections = buildSkillsPromptSections([
    { name: 'creating-new-tickets', mode: 'direct', text: 'x'.repeat(11700) },
    // + the stage's other direct skills at real sizes
  ]);
  expect(sections).not.toMatch(/creating-new-tickets.*omitted: size cap/);
});
test('option-mode injects a readable manifest entry', () => {
  const sections = buildSkillsPromptSections([{ name: 'creating-new-tickets', mode: 'option' }]);
  expect(sections).toMatch(/creating-new-tickets/);
});
```

Plus a config audit test: every stage whose name matches `/ticket/i` must attach `creating-new-tickets` with `mode:"direct"` (fails if someone flips it to `option`).

## 3. ⚠️ NEEDS PERMISSION — stage/config changes

> ⚠️ Scanning prompts and configs is safe; *changing* a stage's skill attachments, switching `option`→`direct`, splitting stages to beat the cap, or raising the 16k cap are prod behaviour changes — do not attempt without explicit user permission.
