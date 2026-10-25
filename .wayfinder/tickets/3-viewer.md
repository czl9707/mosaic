---
id: 3-viewer
title: Viewer — render Tools live with a generated Control panel
labels: [wayfinder:prototype]
blocked-by: [2-contract-impl]
assignee: zane
status: closed
---

## Question

How should the Viewer be architected, and how should the Tool UI look and behave?

Decisions this ticket resolves:

- Viewer stack (framework, canvas/rendering approach, dev server + hot reload mechanism) — technologies were left open at charting.
- How the Viewer loads a Tool, executes it safely, and maps Manifest Controls to panel widgets per Control type.
- Broken-Tool UX: the error panel — a broken Tool surfaces as an error state, never kills the Viewer.
- Prototype the canvas + Control panel to react to before committing.

Display only — editing stays in files, per the glossary.

## Resolution

Prototype built and reacted to; layout verdict: **variant B, split panes** ("the feeling is right").

- **Stack** (prototype-proven): Vite + React 19 + Tailwind v4 + shadcn on the Radix base (Nova preset), components installed via the shadcn CLI; **Kibo UI** color picker for the `color` Control. Native shadcn look kept — component tailoring deferred.
- **Layout**: screen split into flat fixed panes — tools rail (256px) / canvas center / controls rail (320px), a real header (h-14: Blocks mark, tool name, validate badge, theme toggle), uppercase pane titles (h-10), thin status strip (h-9). No resize handles.
- **Panel**: generated per Manifest Control type — slider (+ readout), switch, color swatch → popover picker, segmented select (≤4) / dropdown, input/textarea, seed numeric input, fill (None/Color/Image + upload → data URL), font dropdown from curated list; `hidden` Controls omitted but counted.
- **Canvas**: letterboxed at a fixed aspect with a 16:9 / 4:3 / 1:1 / 9:16 picker; ResizeObserver fits the box to the pane. Canvas size is the Viewer's to set, matching the Frame contract.
- **Broken Tool**: findings list (rule badge + control + message) replaces canvas and panel; header shows findings count; Viewer stays alive. Matches docs/contract.md §7.
- Prototype lives on branch `prototype/viewer-ui` (commits `07c6a88`, `3ca013b`, `4b1a8cd`); the tip carries variant B only — the losing variant A (bento sidebar) remains in the branch's earlier commits as the primary source.

Explicitly deferred by the human: tailoring shadcn components to the pane feel ("keep native shadcn, tune later"), and the global CSS-variable scheme for layout sizing — both carried into [5-viewer-build](5-viewer-build.md). Loading/execution mechanics were out of the prototype's scope (mock data) and are [5-viewer-build](5-viewer-build.md)'s core question.
