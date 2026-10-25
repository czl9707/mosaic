---
id: 7-viewer-layout
title: Viewer layout — sidebar, canvas overlay, Control sections
labels: [wayfinder:grilling]
blocked-by: [3-viewer]
assignee: zane
status: closed
---

## Question

The prototype's three titled panes (Tools / Canvas / Controls) read too verbose. How should the layout slim down, and how do Controls group into sections — including the Contract change that makes grouping declarable?

## Resolution

Decided 2026-10-19, before [5-viewer-build](5-viewer-build.md) began; ticket 5 continues with its remaining topics (Tool loading, execution safety, validate gating, layout sizing).

Layout:

- App header stays. The left Tools sidebar is always visible, fixed width, default expanded; its header row is an accordion trigger that collapses the list vertically. The sidebar is application-level navigation; future app-level nav joins it.
- Canvas pane: no title strip. A floating overlay at the canvas's top-right holds the aspect dropdown, zoom in, zoom out, fit, and fullscreen. Zoom is a display transform only — `frame.width`/`height` and the render output are unchanged; fit resets to the letterbox fit; no pan or drag; scroll-to-zoom allowed. Fullscreen uses the browser Fullscreen API on the canvas pane; the overlay stays visible inside fullscreen.
- The Controls sidebar keeps its header; actions may be added there later.

Control sections:

- Contract: `section` is a mandatory common option on every helper — a non-empty string, declared by every Control including `seed` and `hidden` ones. Omitting it is a compile error in the Tool; R2 is extended to check it (docs/contract.md §4, §6). Sections appear in first-appearance order; there is no fallback section. `values` stays flat — grouping is panel metadata only, Presets unaffected.
- Panel: one section renders as a flat list (no accordion); two or more render one accordion per section; the first two are expanded by default, the rest collapsed. Collapse state is per-session UI, nothing in the Contract.

Schema-library implementation (the `section` helper option and the R2 check) lands in [6-viewer-impl](6-viewer-impl.md).
