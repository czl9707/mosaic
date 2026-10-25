---
id: 6-viewer-impl
title: Implement the Viewer — live render, generated panel, error containment
labels: [wayfinder:task]
blocked-by: [5-viewer-build]
assignee: zane
status: closed
---

## Question

Nothing to decide — build what [5-viewer-build](5-viewer-build.md) decided, using the prototype on `prototype/viewer-ui` as the layout source:

- First step: pnpm monorepo migration per [docs/viewer.md](../../docs/viewer.md) §2 — `libs/contract` (current `src/`, package name `blocks`, keeps the validate CLI), `libs/ui` (shadcn + local components + the Viewer page as one big component), `apps/viewer` (`index.html`, Vite config, CLI entry + launcher, provisional name `@blocks/cli`).
- `blocks viewer [root]` CLI: spawns the Vite dev server on the Tools root; `~/.blocks/registry.json` auto-tracks roots most-recent-first, prunes stale entries on read, bare command opens the newest valid root.
- Load real Tools from the Tools root; discovery via `import.meta.glob`, hot reload (edit `tool.ts` → `?t=` re-import → re-validate → re-render).
- Schema library gains the mandatory `section` helper option and the extended R2 check, per [7-viewer-layout](7-viewer-layout.md).
- Browser validate adapter over the existing core; findings run on load + file change and gate render.
- Execute `render` on the main thread with try/catch per frame; a throwing Tool surfaces in the error panel, never kills the Viewer.
- Generated Control panel over the real Manifest; Kibo picker with the initial-color dot fixed.
- Letterboxed canvas with the aspect picker; layout driven by the four CSS vars (`--pane-w`, `--header-h`, `--row-h`, `--canvas-pad`).

Resolved when a Tool edited on disk updates live in the Viewer, and a broken Tool shows findings without taking the Viewer down.

## Resolution

Built via the `viewer-impl-tdd` workflow (10 agents: migration → 5 serial TDD slices → 3 verifiers → fixer), on `prototype/viewer-ui`, working tree uncommitted pending review.

- **Monorepo**: `pnpm-workspace.yaml` with `libs/contract` (package `blocks`, validate CLI, 35 tests), `libs/ui` (shadcn + prototype components + `Viewer({ tools })` page, 27 tests), `apps/viewer` (`@blocks/cli`, 33 tests). npm artifacts removed; prototype left as reference.
- **Registry**: `apps/viewer/src/registry.ts` — `load/upsert/pick/prune`, path injected (tests use temp dirs), most-recent-first, prune-on-read persists, absolute paths only.
- **CLI**: `src/launch.ts` `resolveToolsRoot` (explicit arg → upsert; bare → newest existing, empty registry falls back to `./tools`; 2+ args → UsageError) + `runViewer` with injected launcher; `src/launcher.ts` starts the Vite dev server in-process, `server.fs.allow` + watcher.add for the outside-app Tools root.
- **Loading/validate**: `blocks:tools-root` plugin serves `virtual:blocks-tools` (a literal `import.meta.glob`), `handleHotUpdate` suppresses full reload and sends `blocks:tool-changed`; app re-imports with `?t=`, re-validates via browser adapter (`src/tool-source.ts`) over the unchanged core through a `blocks/validate` alias; `libs/ui/src/gate.ts` `gate(tool) → "render" | "findings" | "none"` is the single gate. Control values survive edits — the page never remounts.
- **Render**: `libs/ui/src/render-loop.ts` `startRenderLoop({..., frames, onError})` — injectable frame source (tests drive frames), per-frame try/catch, throw stops the loop for that Tool and hits the error panel.
- **Panel**: `libs/ui/src/panel-structure.ts` `panelSections(controls)` — sections in first-appearance order, values flat, table-driven tests; Kibo picker initial-color dot fixed; layout vars only (`--pane-w/--panel-w/--header-h/--row-h/--canvas-pad`; `--panel-w` 320px sizes the Control panel to the prototype's row grids), nothing hardcoded.
- **Verification**: 95 tests green across 3 packages, all typechecks clean, spec sweep pass (every docs/viewer.md §1–6 requirement checked), runtime smoke pass (dev server on a two-Tool root: valid + throwing, registry written to `~/.blocks`). One verifier finding — prod build could not resolve `virtual:blocks-tools` — fixed by moving the plugin to shared `src/tools-root-plugin.ts` used by both dev and build; build requires `BLOCKS_TOOLS_ROOT` (the launcher sets it) and fails fast without it.
- Known rough edge: bare `pnpm build` in `apps/viewer` fails by design without the env var; `vite build` warns on a >500 kB chunk (no code-splitting yet, not a spec requirement).
