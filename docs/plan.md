# Mosaic — Plan

High-level structure only. An open, local-first studio where a coding agent builds parametric visual tools from plain-language briefs, bundled into a single app.

## Audiences

- Primary: technical people who already use coding agents. Open source.
- The first user is us: every capability is dogfooded before it is published.

## Product shape

- One design-tools app (`apps/studio`): the shell plus a bundled tool registry; each tool is a folder in the repo owning its state, engine, tests, and panel.
- A coding agent builds tools in-repo; the studio renders them live with hand-composed accordion panels.
- `pnpm dev` runs the studio; everything else is file edits.
- Local only until most of the plan is done. Hosted version and gallery come last.

## Stage ladder

### Stage 1 — Minimal usable studio (shipped)

- The design-tools app (`apps/studio`) with the bundled tool registry and lazy `/tools/<name>` routes.
- The shell: header, Tools sidebar, the canvas-pane pattern, and the layout-sizing CSS variables.
- The UI kit (`libs/ui`): vendored shadcn components, the Kibo color picker, hooks.
- The first tool, tangent-arc: a bitangent circle-path editor with its own engine modules, tests, and accordion panel, built in-repo.
- Local repo; publish happens at the end of this stage.

### Stage 2 — Quality loop

- Screenshot critique command (agent renders, looks, revises).
- Presets (named control-value sets).

### Stage 3 — Export

- Standalone tool file / embed.

### Later (order free, named when started)

- Page-effects tool class (scroll, cursor, embeddable site components).
- 3D tool class.
- Hosted version + gallery (upload/download).
- Video export, MIDI/timeline.

## Deferred decisions

- License — decide before publish.
- Screenshot/export mechanics — at their stages.

## Principles

- Each stage ends with something usable end-to-end.
- The agent edits files directly; the CLI only does what file edits cannot.
