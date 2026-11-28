# Mosaic Studio

How the Studio runs: launching, the workspace it lives in, the tool authoring pattern, and layout sizing.

## 1. Running the Studio

- `pnpm dev` inside `apps/studio` starts the Vite dev server rooted at the app; the server holds until stopped.

## 2. Workspace layout (pnpm monorepo)

- **`apps/studio`** — the app: `index.html`, Vite config, the shell (`src/components/layout/`: the header, the left sidebar with the Tools list), the shared tool surfaces (`src/components/panel-kit.tsx` for panel controls, `src/components/canvas-pane.tsx` for the zoom/fit canvas box), and the bundled tool registry (`src/tools/registry.ts`).
- **`libs/ui`** — vendored and generated UI only: shadcn components, the vendored Kibo color picker, hooks, and the `cn` helper. No app logic, no pages — anything app-specific lives in `apps/studio`.
- The future hosted platform app gets its own app directory when platform work starts.

## 3. Tool authoring

- A Tool is a bundled folder under `apps/studio/src/tools/`, listed in `src/tools/registry.ts` as `{ name, title, Component }`; `Component` lazy-loads the folder's default export onto its `/tools/<name>` route.
- The folder owns everything about the Tool's logic: its state, its engine modules and their tests, and its canvas content and panel sections. Shared surfaces stay shared: the tool composes its right sidebar from the panel kit (`Sidebar`, `PanelSection`, `SliderRow`, `ToggleRow`, `ColorSwatch` in `src/components/panel-kit.tsx`) and wraps its drawing surface in `CanvasPane` (`src/components/canvas-pane.tsx`). The first Tool is `tangent-arc`, a bitangent circle-path editor; its `index.tsx` composition is the pattern to copy.
- Every control lives inside a `PanelSection` accordion section; sections are the first-class citizen, and tool-specific sections (like tangent-arc's `PathsSection`) stay in the tool folder.
- Tests and checks run per app: `pnpm test`, `pnpm typecheck`, and `pnpm build` inside `apps/studio`.

## 4. Layout sizing

Global CSS variables drive every pane; components read vars, nothing hardcoded:

```css
:root {
  --pane-w: 232px;    /* Tools sidebar */
  --panel-w: 320px;   /* tool panel; fits a row of label + slider + numeric input */
  --header-h: 48px;   /* top header */
  --row-h: 36px;      /* accordion trigger height (panel section headers) */
  --canvas-pad: 24px; /* letterbox padding around the canvas */
}
```

Components: vendored shadcn primitives (Accordion, Slider, Switch, Popover, …), the Kibo color picker, and their hooks; tools compose them freely.
