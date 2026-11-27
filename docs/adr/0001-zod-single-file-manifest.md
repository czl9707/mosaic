# Manifest as a zod export inside `tool.ts`, not a separate JSON file

Status: superseded by [0002-json-manifest](0002-json-manifest.md), whose direction was itself reversed by [0003-bundled-tools](0003-bundled-tools.md).

A Tool's Manifest could be pure data (`manifest.json`, validated by a zod meta-schema, no code execution) or a runtime value inside the Tool module. We chose a single `tool.ts` with `export const controls = z.object({...})`: the Tool's `Values` type is inferred from the same schema (`z.infer`), so Manifest↔code drift is impossible by construction — a renamed Control is a compile error in the Tool itself. A separate JSON manifest would make Validate pure-data, but would force every Tool to hand-write a values interface, reintroducing exactly the drift class Validate exists to catch.

The cost, accepted deliberately: `validate` must import `tool.ts` to read the schema — it **imports the module, never calls `render`**. That is the same exposure the Studio already takes, and importing does not weaken the broken-Tool rule: an import failure is itself a Validate finding (R1), reported, never a crash downstream.

Considered and rejected:

- **`manifest.json` + zod meta-schema** — Validate stays data-only, but schema↔code drift returns; rejected for the reason above.
- **Static extraction of the schema from source text** — avoids execution but requires a fragile hand-rolled parser over zod call syntax; rejected: never hand-parse what an import gives for free.

Consequence for future readers: seeing `import` inside Validate is not a bug and not a rule violation; the Contract's rule is "imports the module, never calls `render`". Reversing this decision (splitting the Manifest back out to JSON) is the change that would need a new ADR.
