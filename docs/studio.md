# Mosaic Studio

How the Studio runs: launching, the workspace it lives in, the tool authoring pattern, and layout sizing.

## 1. Running the Studio

- `pnpm dev` inside `apps/studio` starts the Vite dev server rooted at the app; the server holds until stopped.

## 2. Workspace layout (pnpm monorepo)

- **`apps/studio`** — the app: `index.html`, Vite config, the shell (`src/components/layout/`: the header, the left sidebar with the Tools list), and the bundled tool registry (`src/tools/registry.ts`).
- **`libs/ui`** — vendored and generated UI only: shadcn components, the vendored Kibo color picker, hooks, and the `cn` helper. No app logic, no pages — anything app-specific lives in `apps/studio`.
- The future hosted platform app gets its own app directory when platform work starts.

## 3. Tool authoring

- A Tool is a bundled folder under `apps/studio/src/tools/`, listed in `src/tools/registry.ts` as `{ name, title, Component }`; `Component` lazy-loads the folder's default export onto its `/tools/<name>` route.
- The folder owns everything about the Tool: its state, its engine modules and their tests, and its canvas and panel components. The first Tool is `tangent-arc`, a bitangent circle-path editor.
- `panel.tsx` composes `libs/ui` primitives (Accordion, Slider, Switch, ColorPicker) into the right sidebar: `Sidebar` is the scroller, every control lives inside a `PanelSection` accordion section, and `SliderRow`, `ToggleRow`, and `ColorSwatch` are the row kit. `tangent-arc/panel.tsx` is the pattern to copy.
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
