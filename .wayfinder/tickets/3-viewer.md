---
id: 3-viewer
title: Viewer — render Tools live with a generated Control panel
labels: [wayfinder:prototype]
blocked-by: [2-contract-impl]
assignee: null
status: open
---

## Question

How should the Viewer be architected, and how should the Tool UI look and behave?

Decisions this ticket resolves:

- Viewer stack (framework, canvas/rendering approach, dev server + hot reload mechanism) — technologies were left open at charting.
- How the Viewer loads a Tool, executes it safely, and maps Manifest Controls to panel widgets per Control type.
- Broken-Tool UX: the error panel — a broken Tool surfaces as an error state, never kills the Viewer.
- Prototype the canvas + Control panel to react to before committing.

Display only — editing stays in files, per the glossary.
