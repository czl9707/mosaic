---
id: 4-skill-eval
title: Write the agent-agnostic Skill and eval Brief→Tool reliability
labels: [wayfinder:task]
blocked-by: [6-viewer-impl]
assignee: null
status: open
---

## Question

Two-part ticket:

1. Write the Skill: an agent-agnostic Contract document teaching a coding agent to turn a Brief into a Tool plus Manifest (plain files as source of truth; any skill/AGENTS.md wrapper stays thin).
2. Eval it: define the success measure (what counts as a working Tool, how many Briefs, which ones), run Briefs through the Skill end-to-end (Skill → Tool → `validate` → Viewer), and record the reliability numbers.

Eval method is decided HITL with the human before running. Resolved when the numbers exist and the dogfooded Tool from the eval runs in the Viewer.
