# Blocks Studio

How the real Studio runs: launching, Tool loading, execution, validation gating, layout sizing, and the workspace layout it lives in.

Status: slice-one spec, resolved in [5-viewer-build](../.wayfinder/tickets/5-viewer-build.md).

## 1. Running the Studio

- `blocks studio [root]` — serves the Tools root at `root`. Bare `blocks studio` works where it is run: the current directory if it holds Tool directories, else `./tools` under it, else the newest registry entry whose root still exists, else `./tools`. The server is a Vite dev server configured with that root; the command spawns it. Package name `cli` (this repo's `apps/cli`); its `bin` publishes `blocks`, so `npm exec --package=cli blocks studio` or a global install starts the Studio web UI.
- **Registry**: `~/.blocks/registry.json` tracks Tools roots automatically. Every run upserts the root it was given, most-recent-first; entries whose roots no longer exist are pruned on read. The sidebar lists Tools from every registered root, opened root first. Only the opened root is watched: Tools in other roots load at startup and refresh on the next `studio` run. No symlinks, no copying: Tools stay in their project; the registry stores absolute paths only.

## 2. Workspace layout (pnpm monorepo)

- **`libs/contract`** — the Contract as four modules under package name `blocks`: `blocks/tool` (the interfaces: Tool module shape, Control metadata, `RenderArgs`, `ToolSource`), `blocks/tool-registry` (the §4 authoring helpers a Tool's `tool.ts` imports), `blocks/validate` (the §6 rule checks, pure over source text + evaluated module), and `blocks/tool-loading` (the host-side API: loading a Tool from a `ToolSource` into `LoadedTool`, and the resolved-Control sections over the Manifest). Filesystem-free: no CLI, no file loading — sources come in as a `ToolSource`, one adapter per environment lives app-side.
- **`libs/ui`** — vendored and generated UI only: shadcn components, the vendored Kibo color picker, hooks, and the `cn` helper. No app logic, no Studio page — anything Studio-specific lives in the app.
- **`apps/cli`** — the local studio app and the CLI: `index.html`, Vite config, the Studio page and its components (sidebars, canvas, control panel), one bin (`scripts/main.ts`) dispatching the commands — `studio` (`scripts/studio.ts`), `validate` (`scripts/validate.ts`) — plus the dev-server launcher and the Tool-source adapters (Node file loader, browser fetch — one per environment, never shared). Package name `cli`.
- The future hosted platform app gets its own app directory when platform work starts. Migration to this layout is the first step of [6-viewer-impl](../.wayfinder/tickets/6-viewer-impl.md).

## 3. Tool loading

- **Discovery**: `import.meta.glob` over `<root>/*/tool.ts`, one virtual module per registered root. The opened root's discovery module doubles as the combiner — it inlines its own glob and re-exports the other roots' — so one cache-busted re-import rediscovers everything. A directory that appears under the watched root shows up automatically.
- **Live reload**: Vite watches the opened root only (outside the app directory, pulled in via `server.watch`). On change: re-import `tool.ts` with a `?t=` cache-buster → re-validate → re-render — the same mechanism the file adapter (`apps/cli`'s `tool-source-file.ts`) uses.
- **`blocks/tool` imports** resolve to the `libs/contract` source via alias while the package is unpackaged.

## 4. Execution

- `render` runs on the **main thread** in a `requestAnimationFrame` loop; each call is wrapped in try/catch.
- A throw stops the render loop for that Tool and surfaces as an overlay on the canvas; the Studio never dies (docs/contract.md §7).
- Main thread is a slice-one choice for local dogfooding, where Tool code is the user's own. The **worker sandbox boundary** (OffscreenCanvas, RenderArgs crossing as plain data via postMessage) is parked for the platform era: [czl9707/blocks#2](https://github.com/czl9707/blocks/issues/2).

## 5. Validate in the Studio

- A **browser adapter** (fetch the source text + dynamic import) feeds the existing validate core unchanged — `ToolSource` already isolates the environment.
- Findings run **on Tool load and on every file change**. Control-value edits never re-validate — they cannot affect the schema.
- Findings are **advisory**: a Tool renders whenever its module loads, findings or not. The selected Tool's findings surface as a **toast** over the canvas — R4 (invalid default) is a warning, auto-dismissed after a few seconds; every other rule is an error and stays until the next validation run clears it. A Tool whose `tool.ts` failed to load has no render: the canvas shows a static overlay instead. A throw at render time hits §4's boundary (same overlay behavior).

## 6. Layout sizing

Global CSS variables drive every pane; components read vars, nothing hardcoded:

```css
:root {
  --pane-w: 232px;    /* Tools sidebar; collapse animates to 0 */
  --panel-w: 320px;   /* Control panel; sized to the prototype's row grids (label + slider + numeric input) */
  --header-h: 48px;   /* top header */
  --row-h: 36px;      /* unified header rows: section accordion triggers, CONTROLS header */
  --canvas-pad: 24px; /* letterbox padding around the canvas */
}
```

Components: the prototype's set is final for slice one (inverted switch/slider, segmented select, local Accordion, Kibo picker); remaining work is the picker's initial-color dot fix, carried by [6-viewer-impl](../.wayfinder/tickets/6-viewer-impl.md).
