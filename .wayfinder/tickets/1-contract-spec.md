---
id: 1-contract-spec
title: Define the Tool Contract, Manifest schema, and Validate rules
labels: [wayfinder:grilling]
blocked-by: []
assignee: zane
status: closed
---

## Question

What is the Tool Contract — the rules Tool code must obey — and what exactly does Validate check?

Decisions this ticket resolves:

- Tool file layout: which files make up a Tool, where they live in a project.
- Manifest form: file format (JSON / YAML / TS module), how each Control is declared (name, type, range, default).
- The Control type set for the first slice (slider, color, toggle, upload, …) and each type's value shape.
- How Tool code reads Control values and proves every tunable is a declared Control (no hidden tunables).
- The Validate rule list: every manifest↔code agreement check, and what error output looks like.

Deliverable: a written Contract spec (decisions + rules), ready for the implementation ticket.

## Resolution

The full spec is written: **[docs/contract.md](../../docs/contract.md)**. Decisions behind it:

- **One file per Tool.** A Tool is a directory containing `tool.ts`, a TS ES module. Tools live in the user's project (convention `./tools/<name>/`), never checked into this repo; the CLI takes a path, the Viewer a Tools root. Brik research (official docs) confirmed the gap: brik tools are AI-authored, platform-held, no open file format.
- **Manifest is a zod export inside `tool.ts`** (`export const controls = z.object({...})`), chosen over a separate JSON manifest: `z.infer` types `frame.values` from the same schema, so manifest↔code drift is impossible by construction. Cost accepted: Validate imports the module — refined rule: Validate imports, never calls `render`.
- **Module shape**: default export `render(frame)`; `Frame = { ctx, width, height, time, random, values }` (no `dt`; no input events in slice one; 2D canvas only).
- **Control helpers** — signature `helper(typeOptions?, commonOptions?)`; id from the zod key, common options `default` (required), `label`, `hidden` (pinned, omitted from panel), `readonly` (shown, locked). Slice-one set: `slider`, `toggle`, `color`, `text`, `select` (segmented ≤4 options, else dropdown), `fill` (`none | color | image`, brik's Background-settings pattern), `image` (data-URL string, one per Control), `font` (family name from a curated Viewer list), `seed` (non-negative int). Deferred: gradient, palette, vector, multi-image, action buttons, play/pause, video/SVG/3D pickers.
- **Determinism contract**: same Control values ⇒ same output, via `seed` + `frame.random`; runtime guarantee, not Validate-checkable. Brik has a Seed control but documents no determinism guarantee — we state one.
- **Validate**, in priority order — interface first: R1 imports cleanly, R2 `controls` is a Blocks schema, R3 default export is a function, R4 every `default` valid against its own schema; then source: R5 wiring (every id appears in source), R6 no `Math.random`/`Date.now`/`performance.now`, R7 ids are valid identifiers. All rules run, no early exit; errors are `{ rule, control?, message }[]` — CLI human-readable + `--json`, nonzero exit, Viewer error panel. Stated limits: magic numbers convention-only; runtime errors belong to the Viewer.
- Glossary sharpened: Frame, Fill, Seed added.

Brik parity research lives in this ticket's session; key deferred facts: brik types keyframe-ability per control (timeline concern, out of scope), presets are full value snapshots (Stage 2), interactions are prose-implemented there (deferred here).
