# Manifest as a JSON data file, superseding the zod export inside `tool.ts`

Status: superseded by [0003-bundled-tools](0003-bundled-tools.md).

ADR 0001 chose a zod `controls` export inside `tool.ts` so `Values` could be inferred from the schema. What that choice could not serve is the Control panel as an editor: renaming a label, reordering Controls, hiding one, changing a default are all Manifest edits, and the Studio would have to regenerate TypeScript source text to make them — UI writing TypeScript is exactly the fragility a data file removes. The Manifest moves to **`manifest.json`** in the Tool directory: an array of Control descriptors (array order is panel order) parsed by a zod meta-schema that judges structure only. `tool.ts` shrinks to a hand-written `Values` interface and the default-export `render`; the display `name` and `kind` move into the Manifest file too.

The cost, accepted deliberately: `z.infer` is gone, so every Tool hand-writes its `Values` interface, and Manifest↔code drift is no longer impossible by construction — a renamed Control is caught by `validate` (the id-derived R5 and R7, run over the descriptors) and by the runtime value parsing the Studio performs on every loaded value set, instead of being a compile error in the Tool itself.

Considered and rejected:

- **The panel regenerates the `controls` block in `tool.ts` text** — keeps `z.infer`, but the Studio now emits TypeScript on every edit: formatting, imports, and the Tool owner's own hand-written code share the file, so each write risks clobbering edits no schema knows about; rejected for that fragility.
- **Keeping the export and giving the panel a read-only Manifest copy** — splits the truth in two and still needs source rewriting the day a panel edit lands; rejected.

Consequence for future readers: `tool.ts` no longer imports zod or declares Controls; a stale `controls` export is a `validate` finding with a migration message, not a Contract surface. ADR 0001's "imports the module, never calls `render`" rule survives unchanged — Validate now judges the Manifest as data with or without a loadable module.
