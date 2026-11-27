# Tools as bundled app modules with a static registry, superseding the JSON manifest

ADR 0001 and ADR 0002 served the original model: agent-built portable tools living in the user's project, discovered through a Tools root, described by a per-tool Manifest, judged by a `validate` command, and written back through the panel. That stack was scaffolding around tools nobody had built. The first real tool — tangent-arc — needed custom interaction state, a geometry engine, undo/redo, and SVG export; a Manifest descriptor (an array of Control fields) could not express any of it, and nothing the loader/validate/write-back pipeline offered was used in the making of it.

The Tool moves into the app: `apps/studio/src/tools/`, listed in a static `TOOLS` registry (`apps/studio/src/tools/registry.ts` as `{ name, title, path, Component }`), lazy-loaded per `/tools/<name>` route. Each tool directory owns its engine modules, tests, and panel, composing the shadcn accordion components from `libs/ui`. Retired with the Manifest contract: the external Tools-root loader (`MOSAIC_STUDIO_ROOTS`, `virtual:mosaic-tools`, the tools-root vite plugin, the launcher scripts), the `mosaic validate` command, the static control-panel components, the vite.config contract aliases, and the `mosaic` bin — the app runs with `pnpm dev`, like any Vite app.

Considered and rejected:

- **Richer Manifest descriptors** — extend the JSON to describe engines, undo history, and export targets; that is a second programming language with a parser, in front of TypeScript code the tool author writes anyway; rejected.
- **Keeping the external loader alongside bundling** — the loader exists to discover tools that live outside the repo; with tools bundled, its env vars, virtual module, and validate command are code nothing imports; rejected.

Consequence for future readers: there is no `manifest.json` and no manifest-era Contract; the Manifest-era GLOSSARY terms are gone, and "Registry" now means the bundled `TOOLS` array in `apps/studio/src/tools/registry.ts`. `libs/contract` is deleted. Reversing this decision (restoring runtime tool discovery) is the change that would need a new ADR.
