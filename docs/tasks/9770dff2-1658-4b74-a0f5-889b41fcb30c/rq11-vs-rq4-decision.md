# S2 decision note — rq11 vs rq4 conflict (human reviewer confirmation)

Survey conflict flagged in the task brief: rq11 selected "keep the generic
Nothing to review yet text", contradicting rq4 (same round) plus r2q4 and r2q7
(newer round, both approve specific messages).

Implemented per the new/explicit direction wins rule:

- Merged/contained task branch now returns the explicit reason
  `task branch is already contained in base branch '<base>'` instead of the
  generic empty text ([reviewAssembly.js](/home/server2/.kainbain/runner-work/kb-9770dff2-1658-4b74-a0f5-889b41fcb30c/api/reviewAssembly.js)).
- Missing intended pipeline base still falls back to the repo default, but the
  payload now carries `baseFallback: true`, `intendedBase`, and a human-readable
  `baseFallbackNote` naming both branches.

Human reviewer: confirm at ticket review (see IMPLEMENTATION_PLAN.md design
decisions and the acceptance checklist).
