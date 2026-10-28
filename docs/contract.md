# Mosaic Tool Contract

The rules Tool code must obey. The Skill teaches this document; `validate` enforces the checkable subset; the Studio assumes all of it.

Status: slice-one spec, resolved in [1-contract-spec](../.wayfinder/tickets/1-contract-spec.md).

## 1. A Tool is a directory

- A Tool is a directory containing exactly one contract file, **`tool.ts`**.
- Tools live in the **user's project**, never in this repository. Their location is not fixed: the `validate` CLI takes a Tool directory path, the Studio takes a Tools root. `./tools/<name>/tool.ts` is the convention in a user project, not a rule.
- Extra files may sit beside `tool.ts` (assets, notes). In slice one they are not part of the contract.

## 2. Module shape

`tool.ts` is a TypeScript ES module with exactly two contract exports, plus two optional:

```ts
import { z } from "zod";
import { slider, color, fill, seed } from "mosaic/tool-registry";
import type { RenderArgs } from "mosaic/tool";

export type Values = z.infer<typeof controls>;

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" }),
  hue: color(undefined, { default: "#33ccff", label: "Hue", section: "Color" }),
  bg: fill(undefined, { default: { kind: "color", value: "#111111" }, label: "Background", section: "Color" }),
  seed: seed(undefined, { default: 1, label: "Seed", section: "Random" }),
});

export const kind = "motion";

export const name = "Orbit Rings";

export default function render(args: RenderArgs): void {
  const { ctx, width, height, time, values } = args;
  // draw one frame using only values and time — no other variability;
  // values.grain() etc. are the Tool's random streams (section 5)
}
```

- `controls` — the **Manifest**: a zod object whose every property is declared with a Contract helper (section 4). This export is the sole source of the Control panel and the `Values` type.
- default export — **`render`**: draws exactly one frame. Called repeatedly while the Tool is displayed. It must not throw (a throw surfaces as an overlay on the Studio's canvas) and must not mutate anything outside the canvas.
- `kind` — optional; `"static"` or `"motion"`. Absent — or anything else — means `"motion"`. It declares the Tool's output and drives the Studio's playback chrome: a `motion` Tool gets pause/resume on the canvas toolbar; a `static` Tool is drawn once per Control value set, with no playback controls. Pausing stops `time` from advancing (section 3); it is Studio chrome, never a Control, because the clock is the Studio's.
- `name` — optional; the Tool's **display name**: a non-empty human-readable string the Studio shows in its sidebar and breadcrumb. Absent — or anything else — falls back to the Tool directory's name, which stays the Tool's identity everywhere else (the URL param, value state, reload tracking); the display name is presentation only.

Because `Values` is inferred from `controls`, schema and code cannot drift: a renamed Control is a compile error in the Tool itself.

## 3. RenderArgs

`render` receives a single `RenderArgs`:

| field | type | meaning |
|---|---|---|
| `ctx` | `CanvasRenderingContext2D` | the canvas to draw on; 2D only in slice one |
| `width`, `height` | `number` | canvas size in pixels, set by the Studio, not a Control |
| `time` | `number` | seconds since the Tool started rendering |
| `values` | `Values` | the current Control values; a `seed` Control's slot carries its random stream, seeded by the Control's stored number (section 5) |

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
| `section` | required; non-empty string naming the panel section the Control belongs to |
| `hidden` | not user-editable: declared and present in `values`, pinned to `default`, omitted from the panel |

Every Control declares a `section` (R2 checks it). Sections appear on the panel in first-appearance order; there is no default section. Grouping is panel metadata only: `values` stays flat regardless of sections.

The **id** of a Control is its key in the `controls` object. It must be a valid JS identifier (R7) and is what `values`, wiring checks, and Presets refer to.

Helpers:

| helper | type options | value shape | panel |
|---|---|---|---|
| `slider` | `min`, `max`, `step` | `number` | slider |
| `toggle` | — | `boolean` | switch |
| `color` | — | `"#rrggbb"` | color picker |
| `text` | `multiline` | `string` | input, or textarea when `multiline` |
| `select` | `options: string[]`, `widget: "segmented" \| "dropdown"` | `string`, one of `options` | ≤4 options → segmented, else dropdown; `widget` overrides |
| `fill` | — | `{ kind: "color", value: "#rrggbb" \| "#rrggbbaa" } \| { kind: "image", value: "<data-url>" }` | color swatch (with alpha) ⇄ image picker |
| `image` | — | data-URL string; `default` optional (none) | upload; one image per Control — several images = several Controls |
| `font` | — | family-name string from the Studio's curated font list | font picker; uploads deferred |
| `seed` | — | stored: non-negative integer; the Tool's `values` slot is `() => number` — a random stream seeded by that integer | numeric input; several `seed` Controls give independent streams |
| `action` | — | press count: non-negative integer, starts at `0` | button; pressing bumps the count in `values`, and the Tool's `render` reacts to the change |
| `multiImage` | `max` | array of data-URL strings, at most `max` entries | upload to append, remove one, reorder |

Values are always plain and serializable (numbers, booleans, strings, data URLs, arrays of data URLs, the `fill` union) so Control-value sets can be saved as Presets later. A `fill` has no none case: a Tool that draws no background simply never reads it; an invisible background is color with alpha `00`. A `seed` Control's stored value is its integer; the random stream at its slot in `args.values` is Studio-derived per frame (section 5), so what Presets save stays the plain number.

An `action` carries state as a count, so it stays a plain serializable value like every other Control: the panel button is stateless and only increments. A Tool detects a press by comparing the count against its previous frame, which is why the count lives in `values` at all.

**Deferred types**, named here as future: gradient, palette, 2D vector, video/SVG/3D pickers.

## 5. Determinism

A Tool's `seed` Controls are its only random sources. Each Control's stored value is a non-negative integer; the Studio seeds one PRNG with it and hands the Tool the stream at that Control's slot in `args.values`. The streams reset every frame: **the same Control values produce the same output, every run** — per stream and overall. Several `seed` Controls give independent streams, so one aspect can be re-seeded without touching another. A Tool that needs no randomness declares no `seed` Control — `RenderArgs` carries no random source.

This is a runtime guarantee provided by the system, not a static check; `validate` does not test it (R-list below is static-only). Direct entropy in Tool code — `Math.random`, `Date.now`, `performance.now` — stays banned (R6).

An `action` press is user input, like `time` is: it changes `values` mid-run, and determinism holds per value set — the same values produce the same frame.

## 6. Validate

`validate <tool-dir>` checks that a Tool obeys the Contract. It **imports the module, never calls `render`**. Rules run in priority order — the interface first (R1–R4), then the source (R5–R7); every rule runs, there is no early exit.

Interface rules:

- **R1 imports** — `tool.ts` imports without throwing.
- **R2 schema** — a `controls` export exists and is a Mosaic schema: a zod object whose every property carries helper metadata, including the required non-empty `section`. A bare zod schema (or a non-schema) is an error naming the offending property.
- **R3 render** — the default export is a function.
- **R4 defaults** — every Control's `default` is valid against its own schema: slider within `[min, max]` and step-aligned; color matches `#rrggbb`; select's default ∈ `options`; seed a non-negative integer; `fill`'s `value` matches its `kind` (`#rrggbb`/`#rrggbbaa` for color); font's default is in the curated font list; `action`'s default is `0`; `multiImage`'s default is an array of data-URL strings within `max`.

Source rules:

- **R5 wiring** — every Control id appears somewhere in the Tool source. Catches declared-but-unused Controls; it is a text search, deliberately crude.
- **R6 banned identifiers** — the source uses no `Math.random`, `Date.now`, or `performance.now`. All variability flows through `args.time` and `args.values` (a `seed` Control's stream included).
- **R7 naming** — every Control id is a valid JS identifier.

**Output**: an array of `{ rule, control?, message }`, one entry per failure. The CLI prints it human-readable and exits nonzero; `--json` prints the array for agents; the Studio shows the same array as a toast.

**What Validate does not check**: magic numbers — undeclared constants in Tool code are undecidable in general and stay a convention: if a value can vary, it must be a Control. Runtime behavior — Validate never renders; a Tool that throws at render time surfaces as an overlay on the Studio's canvas.

## 7. Broken Tools

A broken Tool is data, never a crash: `validate` reports R1–R7 failures; the Studio shows the error list or the runtime throw and keeps running. Nothing downstream of a Tool depends on that Tool being valid.
