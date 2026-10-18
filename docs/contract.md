# Blocks Tool Contract

The rules Tool code must obey. The Skill teaches this document; `validate` enforces the checkable subset; the Viewer assumes all of it.

Status: slice-one spec, resolved in [1-contract-spec](../.wayfinder/tickets/1-contract-spec.md).

## 1. A Tool is a directory

- A Tool is a directory containing exactly one contract file, **`tool.ts`**.
- Tools live in the **user's project**, never in this repository. Their location is not fixed: the `validate` CLI takes a Tool directory path, the Viewer takes a Tools root. `./tools/<name>/tool.ts` is the convention in a user project, not a rule.
- Extra files may sit beside `tool.ts` (assets, notes). In slice one they are not part of the contract.

## 2. Module shape

`tool.ts` is a TypeScript ES module with exactly two contract exports:

```ts
import { z } from "zod";
import { slider, color, fill, seed } from "blocks/tool"; // specifier provisional; final package name is deferred

export type Values = z.infer<typeof controls>;

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed" }),
  hue: color(undefined, { default: "#33ccff", label: "Hue" }),
  bg: fill(undefined, { default: { kind: "color", value: "#111111" }, label: "Background" }),
  seed: seed(undefined, { default: 1, label: "Seed" }),
});

export default function render(frame: Frame): void {
  const { ctx, width, height, time, random, values } = frame;
  // draw one frame using only values, time, and random — no other variability
}
```

- `controls` — the **Manifest**: a zod object whose every property is declared with a Contract helper (section 4). This export is the sole source of the Control panel and the `Values` type.
- default export — **`render`**: draws exactly one frame. Called repeatedly while the Tool is displayed. It must not throw (a throw surfaces in the Viewer's error panel) and must not mutate anything outside the canvas.

Because `Values` is inferred from `controls`, schema and code cannot drift: a renamed Control is a compile error in the Tool itself.

## 3. Frame

`render` receives a single `Frame`:

| field | type | meaning |
|---|---|---|
| `ctx` | `CanvasRenderingContext2D` | the canvas to draw on; 2D only in slice one |
| `width`, `height` | `number` | canvas size in pixels, set by the Viewer, not a Control |
| `time` | `number` | seconds since the Tool started rendering |
| `random` | `() => number` | the Tool's random source, derived from the Seed Control (section 5) |
| `values` | `Values` | the current Control values |

Slice one has no `dt` and no input events (pointer, scroll). Both are future additions; neither is legal to synthesize inside Tool code (see R6).

## 4. Controls and helpers

A **Control** is one entry in `controls`, declared with a helper. Helpers have one signature:

```
helper(typeOptions?, commonOptions?)
```

Common options (all helpers):

| option | meaning |
|---|---|
| `default` | required; the Control's initial value, validated against its own schema (R4) |
| `label` | required; the Control's display name on the panel |
| `hidden` | not user-editable: declared and present in `values`, pinned to `default`, omitted from the panel |

The **id** of a Control is its key in the `controls` object. It must be a valid JS identifier (R7) and is what `values`, wiring checks, and Presets refer to.

Helpers:

| helper | type options | value shape | panel |
|---|---|---|---|
| `slider` | `min`, `max`, `step` | `number` | slider |
| `toggle` | — | `boolean` | switch |
| `color` | — | `"#rrggbb"` | color picker |
| `text` | `multiline` | `string` | input, or textarea when `multiline` |
| `select` | `options: string[]`, `widget: "segmented" \| "dropdown"` | `string`, one of `options` | ≤4 options → segmented, else dropdown; `widget` overrides |
| `fill` | — | `{ kind: "none" } \| { kind: "color", value: "#rrggbb" } \| { kind: "image", value: "<data-url>" }` | color swatch ⇄ image picker |
| `image` | — | data-URL string; `default` optional (none) | upload; one image per Control — several images = several Controls |
| `font` | — | family-name string from the Viewer's curated font list | font picker; uploads deferred |
| `seed` | — | non-negative integer | numeric input |

Values are always plain and serializable (numbers, booleans, strings, data URLs, the `fill` union) so Control-value sets can be saved as Presets later.

**Deferred types**, named here as future: gradient, palette, 2D vector, multi-image, action buttons, play/pause, video/SVG/3D pickers.

## 5. Determinism

A Tool with a `seed` Control is deterministic: **the same Control values produce the same output, every run** — `frame.random` is derived from the seed. A Tool without one gets a fresh random source per run (pure motion tools need no determinism).

This is a runtime guarantee provided by the system, not a static check; `validate` does not test it (R-list below is static-only). Tool code obtains randomness *only* through `frame.random` (R6).

## 6. Validate

`validate <tool-dir>` checks that a Tool obeys the Contract. It **imports the module, never calls `render`**. Rules run in priority order — the interface first (R1–R4), then the source (R5–R7); every rule runs, there is no early exit.

Interface rules:

- **R1 imports** — `tool.ts` imports without throwing.
- **R2 schema** — a `controls` export exists and is a Blocks schema: a zod object whose every property carries helper metadata. A bare zod schema (or a non-schema) is an error naming the offending property.
- **R3 render** — the default export is a function.
- **R4 defaults** — every Control's `default` is valid against its own schema: slider within `[min, max]` and step-aligned; color matches `#rrggbb`; select's default ∈ `options`; seed a non-negative integer; `fill`'s `value` matches its `kind`; font's default is in the curated font list.

Source rules:

- **R5 wiring** — every Control id appears somewhere in the Tool source. Catches declared-but-unused Controls; it is a text search, deliberately crude.
- **R6 banned identifiers** — the source uses no `Math.random`, `Date.now`, or `performance.now`. All variability flows through `frame.random`, `frame.time`, and `frame.values`.
- **R7 naming** — every Control id is a valid JS identifier.

**Output**: an array of `{ rule, control?, message }`, one entry per failure. The CLI prints it human-readable and exits nonzero; `--json` prints the array for agents; the Viewer renders the same array in its error panel.

**What Validate does not check**: magic numbers — undeclared constants in Tool code are undecidable in general and stay a convention: if a value can vary, it must be a Control. Runtime behavior — Validate never renders; a Tool that throws at render time surfaces in the Viewer's error panel.

## 7. Broken Tools

A broken Tool is data, never a crash: `validate` reports R1–R7 failures; the Viewer shows the error list or the runtime throw and keeps running. Nothing downstream of a Tool depends on that Tool being valid.
