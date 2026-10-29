# Mosaic Tool Contract

The rules Tool code must obey. The Skill teaches this document; `validate` enforces the checkable subset; the Studio assumes all of it.

Status: slice-one spec, resolved in [1-contract-spec](../.wayfinder/tickets/1-contract-spec.md). The Manifest's home is decided in [ADR 0002](adr/0002-json-manifest.md).

## 1. A Tool is a directory

- A Tool is a directory containing the contract file, **`tool.ts`**, and its Manifest data file, **`manifest.json`**.
- Tools live in the **user's project**, never in this repository. Their location is not fixed: the `validate` CLI takes a Tool directory path, the Studio takes a Tools root. `./tools/<name>/` is the convention in a user project, not a rule.
- Extra files may sit beside them (assets, notes). In slice one they are not part of the contract.

## 2. Module and Manifest shape

`tool.ts` is a TypeScript ES module with exactly one contract export — the default `render` — plus the Tool's hand-written `Values` interface:

```ts
import type { Fill, RenderArgs } from "mosaic/tool";

interface Values {
  speed: number;
  hue: string;
  bg: Fill;
  seed: () => number;
}

export default function render(args: RenderArgs<Values>): void {
  const { ctx, width, height, time, values } = args;
  // draw one frame using only values and time — no other variability;
  // values.seed() etc. are the Tool's random streams (section 5)
}
```

The interface stays module-local (exporting it is harmless but not part of the Contract); its slots must line up with the Manifest's Control ids — a `seed` slot is `() => number` (section 5), every other slot is the plain value shape of its Control type (section 4).

`manifest.json` is the **Manifest**: the Tool's tunable parameters as data. Its top level carries two optional fields, `name` and `kind`, and the `controls` array — one descriptor per Control, in panel order:

```json
{
  "name": "Orbit Rings",
  "kind": "motion",
  "controls": [
    { "id": "speed", "type": "slider", "min": 0, "max": 5, "step": 0.1, "default": 1, "label": "Speed", "section": "Motion" },
    { "id": "seed", "type": "seed", "default": 1, "label": "Seed", "section": "Random" }
  ]
}
```

- default export — **`render`**: draws exactly one frame. Called repeatedly while the Tool is displayed. It must not throw (a throw surfaces as an overlay on the Studio's canvas) and must not mutate anything outside the canvas.
- `name` — optional; the Tool's **display name**: a non-empty human-readable string the Studio shows in its sidebar and breadcrumb. Absent — or anything else — falls back to the Tool directory's name, which stays the Tool's identity everywhere else (the URL param, value state, reload tracking); the display name is presentation only.
- `kind` — optional; `"static"` or `"motion"`. Absent — or anything else — means `"motion"`. It declares the Tool's output and drives the Studio's playback chrome: a `motion` Tool gets pause/resume on the canvas toolbar; a `static` Tool is drawn once per Control value set, with no playback controls. Pausing stops `time` from advancing (section 3); it is Studio chrome, never a Control, because the clock is the Studio's.

The Manifest being data means the panel can edit it directly (the Studio's edit mode writes the file), and the descriptor ids are the one seam between file and code: a renamed id must be renamed in `Values` too. Nothing compiles that agreement in — `validate` (R5, R7) and the Studio's runtime value parsing catch the drift instead.

## 3. RenderArgs

`render` receives a single `RenderArgs`:

| field | type | meaning |
|---|---|---|
| `ctx` | `CanvasRenderingContext2D` | the canvas to draw on; 2D only in slice one |
| `width`, `height` | `number` | canvas size in pixels, set by the Studio, not a Control |
| `time` | `number` | seconds since the Tool started rendering |
| `values` | `Values` | the current Control values; a `seed` Control's slot carries its random stream, seeded by the Control's stored number (section 5) |

Slice one has no `dt` and no input events (pointer, scroll). Both are future additions; neither is legal to synthesize inside Tool code (see R6).

## 4. Controls and descriptors

A **Control** is one entry in the Manifest's `controls` array: a descriptor object naming its `type` and carrying its type options flat. The array order is the panel order.

Common fields (every descriptor):

| field | meaning |
|---|---|
| `id` | the Control's name: a valid JS identifier (R7) and what `values`, wiring checks, and Presets refer to |
| `default` | required — except `image`, where it may be omitted (none); the Control's initial value, validated for its type (R4) |
| `label` | required; non-empty; the Control's display name on the panel |
| `section` | required; non-empty after trimming; names the panel section the Control belongs to |
| `hidden` | optional boolean; not user-editable: present in `values`, pinned to `default`, omitted from the panel |

Every Control declares a `section` (the meta-schema checks it). Sections appear on the panel in first-appearance order; there is no default section. Grouping is panel metadata only: `values` stays flat regardless of sections.

Types:

| type | type options | value shape | panel |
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

Two readers judge a Manifest, and they split cleanly. The **meta-schema** (`parseManifest`) judges structure only: known `type`, required fields present, type options sane (`slider` numbers with `min ≤ max` and positive `step`; `select` at least two options and a valid `widget`; `multiImage` a positive integer `max`), duplicate ids rejected, no unknown fields beyond the descriptor shape. It never judges whether a default **value** suits its type — that is R4's business. The **value schema** (`valuesSchemaOf`) is the runtime zod schema over the whole value set: each slot accepts exactly what its Control type admits, and a `seed` slot parses its stored integer into the seedrandom stream the Tool reads. Renaming a label, reordering, hiding, or changing a default are pure data edits; renaming an **id** or changing type options touches `tool.ts` too and stays a file edit.

Values are always plain and serializable (numbers, booleans, strings, data URLs, arrays of data URLs, the `fill` union) so Control-value sets can be saved as Presets later. A `fill` has no none case: a Tool that draws no background simply never reads it; an invisible background is color with alpha `00`. A `seed` Control's stored value is its integer; the random stream at its slot in `args.values` is Studio-derived per frame (section 5), so what Presets save stays the plain number.

An `action` carries state as a count, so it stays a plain serializable value like every other Control: the panel button is stateless and only increments. A Tool detects a press by comparing the count against its previous frame, which is why the count lives in `values` at all.

**Deferred types**, named here as future: gradient, palette, 2D vector, video/SVG/3D pickers.

## 5. Determinism

A Tool's `seed` Controls are its only random sources. Each Control's stored value is a non-negative integer; the Studio seeds one PRNG with it and hands the Tool the stream at that Control's slot in `args.values`. The streams reset every frame: **the same Control values produce the same output, every run** — per stream and overall. Several `seed` Controls give independent streams, so one aspect can be re-seeded without touching another. A Tool that needs no randomness declares no `seed` Control — `RenderArgs` carries no random source.

This is a runtime guarantee provided by the system, not a static check; `validate` does not test it (R-list below is static-only). Direct entropy in Tool code — `Math.random`, `Date.now`, `performance.now` — stays banned (R6).

An `action` press is user input, like `time` is: it changes `values` mid-run, and determinism holds per value set — the same values produce the same frame.

## 6. Validate

`validate <tool-dir>` checks that a Tool obeys the Contract. It **imports the module, never calls `render`** — the Manifest needs no import at all: it is read as data (`manifest.json`) and handed to the check alongside the evaluated module. Rules run in priority order — the interface first (R1–R4), then the source (R5–R7); every rule runs, there is no early exit.

Interface rules:

- **R1 imports** — `tool.ts` imports without throwing.
- **R2 manifest** — `manifest.json` parses as a Manifest (the meta-schema: known types, required fields, sane type options, no duplicate ids, no unknown fields). A missing or unparsable file is a finding here too, never a crash: the Tool checks what it can with no Manifest. A `controls` export still present in `tool.ts` is also an R2 finding: the Manifest moved to `manifest.json` — delete the export and write its descriptors into the file.
- **R3 render** — the default export is a function.
- **R4 defaults** — every Control's `default` is valid for its type: slider within `[min, max]` and step-aligned; color matches `#rrggbb`; select's default ∈ `options`; seed a non-negative integer; `fill`'s `value` matches its `kind` (`#rrggbb`/`#rrggbbaa` for color, a data-URL for image); image's default, when present, a data-URL; font's default is in the curated font list; `action`'s default is exactly `0`; `multiImage`'s default is an array of data-URL strings within `max`. The same per-Control value schemas the Studio applies at runtime judge the defaults here.

Source rules:

- **R5 wiring** — every Control id appears somewhere in the Tool source. Catches declared-but-unused Controls; it is a text search, deliberately crude.
- **R6 banned identifiers** — the source uses no `Math.random`, `Date.now`, or `performance.now`. All variability flows through `args.time` and `args.values` (a `seed` Control's stream included).
- **R7 naming** — every Control id is a valid JS identifier and not a reserved word (a reserved word could never be read off `values`).

**Output**: an array of `{ rule, control?, message }`, one entry per failure. The CLI prints it human-readable and exits nonzero; `--json` prints the array for agents; the Studio shows the same array as a toast.

**What Validate does not check**: magic numbers — undeclared constants in Tool code are undecidable in general and stay a convention: if a value can vary, it must be a Control. Runtime behavior — Validate never renders; a Tool that throws at render time surfaces as an overlay on the Studio's canvas.

## 7. Broken Tools

A broken Tool is data, never a crash: `validate` reports R1–R7 failures; the Studio shows the error list or the runtime throw and keeps running. Nothing downstream of a Tool depends on that Tool being valid.
