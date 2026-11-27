# Mosaic

An open, local-first studio where a coding agent builds small parametric visual tools (motion, generative, 2D) from plain-language briefs. Tools are bundled folders inside a single app.

## Language

### Artifacts

**Tool**:
A small parametric visual program: a bundled folder under `apps/studio/src/tools/` that owns its state, its engine modules, its tests, and its panel. The unit users create, tune, and share.
_Avoid_: project (overloaded), app, brik

**Preset**:
A named set of a Tool's control values.
_Avoid_: profile, save state

### System parts

**Contract**:
The rules Tool code must obey: a bundled folder under `apps/studio/src/tools/`, one default-exported page component, all state and engine logic owned by the folder, the panel composed from `libs/ui` into accordion sections.
_Avoid_: convention, guidelines

**Registry**:
The bundled tool registry (`apps/studio/src/tools/registry.ts`): one `{ name, title, Component }` entry per Tool; `Component` lazy-loads the Tool's page component onto its `/tools/<name>` route.
_Avoid_: loader, plugin list, bookmarks

**Panel**:
A Tool's right sidebar, hand-composed in its `panel.tsx` from `libs/ui` components into accordion sections; `tangent-arc/panel.tsx` (`Sidebar`, `PanelSection`, `SliderRow`, `ToggleRow`, `ColorSwatch`) is the pattern. Sections are the first-class citizen; nothing renders outside one.
_Avoid_: inspector, drawer, form

**Shell**:
The shared chrome around every Tool: the header, the left sidebar's Tools list, and the canvas-pane pattern (a bordered box wrapping the tool's drawing surface, letterboxed in the app zone). A Tool renders inside it and owns everything below the header.
_Avoid_: frame, layout

### Operations

**Brief**:
The plain-language description of what the user wants a Tool to do, given to the agent.
_Avoid_: prompt (reserved for lower-level agent messaging), request

## Naming rules for types

1. **Domain names come from this glossary first.** A new shared concept is added to Language, then code uses that word. No synonyms.
2. **Prefixes mark role, never source.** A layer's reshaping of a shared concept is Role + Concept: `ToolEntry` (a Tool as the Registry lists it — name, title, component). Which package a type lives in is what the import path says, never the name.
3. **No shuttle types.** A type that only ferries a key and its value between two files dies when a plain `Record`/tuple does the job. Nouns earn existence by carrying behavior or constraint — never `Entry`, `Item`, `Wrapper`, `Info`, `Data`.
