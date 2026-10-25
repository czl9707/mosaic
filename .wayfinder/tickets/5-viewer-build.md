---
id: 5-viewer-build
title: Viewer build decisions — Tool loading, execution safety, layout sizing
labels: [wayfinder:grilling]
blocked-by: [3-viewer]
assignee: zane
status: closed
---

## Question

The prototype settled the look (split panes, native shadcn, Kibo picker) with mock data. This ticket settles how the real Viewer runs:

- **Loading**: how the Viewer discovers Tools under a Tools root and loads `tool.ts` live — import pipeline, dev server + hot reload mechanism (re-validate + re-render on file change).
- **Execution safety**: where `render` runs (main thread, worker, iframe), how a throwing Tool is contained, and how the Frame (ctx, width/height per aspect, time, seeded random, values) reaches it.
- **Validate in the Viewer**: when findings run (on load, on change), and how they gate render.
- **Layout sizing**: the global CSS-variable scheme for pane widths, header/strip heights, and canvas padding — set up together with the human, plus the deferred shadcn component tailoring.

Resolved when these are decided and written down (spec note or ADR); implementation is [6-viewer-impl](6-viewer-impl.md).

## Resolution

All four areas decided with the human; full spec at [docs/viewer.md](../../docs/viewer.md).

- **Loading**: `blocks viewer [root]` (default `./tools` in cwd) spawns the Vite dev server; `~/.blocks/registry.json` auto-tracks roots most-recent-first and prunes stale entries on read — no symlinks, no copying. Discovery via `import.meta.glob` over `<root>/*/tool.ts`; live reload = Vite watches the root → `?t=` re-import → re-validate → re-render. `blocks/tool` aliases to contract source while unpackaged.
- **Execution safety**: main thread, rAF, try/catch per frame; a throw stops that Tool's loop and surfaces in the error panel. Worker sandbox (OffscreenCanvas + postMessage Frame) parked for the platform era at [czl9707/blocks#2](https://github.com/czl9707/blocks/issues/2) — R6 stays an authoring aid, never a security boundary.
- **Validate in the Viewer**: browser adapter (fetch source + dynamic import) over the existing `ToolSource` core, unchanged. Findings run on load and on file change; Control-value edits never re-validate. Zero findings gates render.
- **Layout sizing**: four CSS vars — `--pane-w: 232px` (both side panes, collapse animates to 0), `--header-h: 48px`, `--row-h: 36px` (unified header rows incl. accordion triggers), `--canvas-pad: 24px`; no status strip. Prototype's component set final for slice one; only the Kibo picker initial-color dot remains (6-viewer-impl).
- **Workspace** (unlocked during the session, folded here): pnpm monorepo — `libs/contract` (package name `blocks`, hosts the validate CLI), `libs/ui` (shadcn + local components + the Viewer page as one big component), `apps/viewer` (`index.html`, Vite config, `blocks viewer` entry + launcher; provisional name `@blocks/cli`). Migration is 6-viewer-impl's first step.
