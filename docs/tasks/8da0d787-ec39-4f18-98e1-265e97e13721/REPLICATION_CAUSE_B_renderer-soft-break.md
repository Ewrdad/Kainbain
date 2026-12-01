# REPLICATION — Cause B: Description tab collapses soft line breaks

**WIDE_NET ref:** §2.4 + §3 Cause B.
**Claim:** `parseMarkdownBlocks` (`frontend/src/components/common/markdownSections.js` ~617–641) joins consecutive paragraph lines with `paragraphLines.join(' ')`, so a stored goal with single `\n`s but no blank lines / markers renders as one paragraph even though storage preserved every newline. KB-6FAD (6 newlines, no blank-line structure) is the exemplar.
**Replicable:** YES — fully local, no prod, no agents.

## 1. Safe local replication

### Step 1 — unit-level: feed KB-6FAD-shaped text to the parser

```bash
# From the repo root; adapts to the repo's JS test runner (vitest/jest)
npx vitest run frontend/src/components/common/markdownSections.test.jsx \
  -t "soft break" 2>&1 | tail -20
```

Manual probe (node, no writes):

```js
import { parseMarkdownBlocks } from './frontend/src/components/common/markdownSections.js';
const kb6fadLike = "Show hint on docs-only reviews\nSource: parent bug task 278cd8c8\nIt should only show when empty\nNo toggle needed\nFifth line here\nSixth line here\nSeventh line here";
const blocks = parseMarkdownBlocks(kb6fadLike);
console.log(JSON.stringify(blocks, null, 2));
// Expected pre-fix: ONE { type:'paragraph', text: '<all lines joined with spaces>' }
```

### Step 2 — contrast with real markdown (proves the renderer works)

```js
const md = "## Findings\n\n- item one\n- item two\n\n```mermaid\ngraph TD;A-->B;\n```\n";
console.log(JSON.stringify(parseMarkdownBlocks(md), null, 2));
// Expected: h2 + list + code blocks — MarkdownViewer handles these
// (see MarkdownViewer.mermaid.test.jsx, MarkdownViewer.spans.test.jsx)
```

### Step 3 — visual check (optional, local dev server only)

Paste the `kb6fadLike` string and the `md` string into any view that renders `TaskGoalSection.jsx` preview (`MarkdownViewer content={title}`) and compare: prose collapses, markdown does not.

## 2. Suggested regression tests (examples)

```jsx
// Example: soft-break collapsing is the documented behaviour under test
import { parseMarkdownBlocks } from './markdownSections.js';
test('single newlines inside a paragraph collapse to spaces (Cause B)', () => {
  const blocks = parseMarkdownBlocks('line one\nline two\nline three');
  expect(blocks).toHaveLength(1);
  expect(blocks[0].text).toBe('line one line two line three');
});
test('blank-line + markers produce distinct blocks', () => {
  const blocks = parseMarkdownBlocks('## H\n\n- a\n- b\n');
  expect(blocks.map(b => b.type)).toEqual(expect.arrayContaining(['h2', 'list']));
});
test('mermaid fence survives block parsing', () => {
  const blocks = parseMarkdownBlocks('```mermaid\ngraph TD;A-->B;\n```');
  expect(blocks.some(b => /mermaid/.test(b.text ?? b.lang ?? ''))).toBe(true);
});
```

These tests pin current behaviour. Whether soft-break collapsing *should* change (e.g. render `<br/>`, preserve single breaks in tickets) is a product decision — see WIDE_NET §3 Cause B "Cons".

## 3. Permission notes

None required for the above. Do NOT "verify" by editing a production ticket's goal to add blank lines — that mutates prod data. If a before/after screenshot is needed, use a scratch task on dev.
