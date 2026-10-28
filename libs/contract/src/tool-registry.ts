/**
 * The authoring helpers a Tool's `tool.ts` imports (docs/contract.md §4):
 * one helper per Control kind, each stamping its metadata onto a zod schema.
 * The stamp is what mosaic/validate (R2) and mosaic/tool-loading's panel
 * read the Manifest through.
 */

import { z } from "zod";
import seedrandom from "seedrandom";
import type {
  CommonOptions,
  ControlMeta,
  ControlType,
  Fill,
  ImageCommonOptions,
  MultiImageCommonOptions,
} from "./tool.js";

/** Everything a Tool's tool.ts imports. */
export { z };

// Registered symbol: a Tool's helpers and the validate core can come from
// two module instances (src via tsx, dist via Node resolution — docs/studio.md
// §3 unpackaged aliasing). Symbol.for makes the metadata key shared, so R2
// sees helper-built Controls across instance boundaries.
export const CONTROL_META = Symbol.for("mosaic.control");

/** Slice-one curated font list; the Studio's picker offers exactly these. */
export const CURATED_FONTS = [
  "system-ui",
  "serif",
  "sans-serif",
  "monospace",
  "Arial",
  "Helvetica",
  "Georgia",
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Impact",
  "Comic Sans MS",
] as const;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const DATA_URL = /^data:image\//;

function labelAndSectionOf(
  type: ControlType,
  common: { label?: unknown; section?: unknown },
): { label: string; section: string } {
  if (typeof common.label !== "string" || common.label.length === 0) {
    throw new Error(`${type}: common options must include a non-empty label`);
  }
  if (typeof common.section !== "string" || common.section.trim().length === 0) {
    throw new Error(`${type}: common options must include a non-empty section`);
  }
  return { label: common.label, section: common.section.trim() };
}

// The common tail every helper stores, checked and normalized. Callers that
// allow an optional default (image) use this directly.
function stampedCommon<T extends { label?: unknown; section?: unknown }>(
  type: ControlType,
  common: T,
): T & { label: string; section: string } {
  return { ...common, ...labelAndSectionOf(type, common) };
}

function commonOf<T>(type: ControlType, common?: CommonOptions<T>): CommonOptions<T> {
  if (typeof common !== "object" || common === null || !("default" in common)) {
    throw new Error(`${type}: common options must include a default`);
  }
  return stampedCommon(type, common);
}

function withMeta<S extends z.ZodType>(
  schema: S,
  type: ControlType,
  typeOptions: Record<string, unknown>,
  common: { default?: unknown; label: string; section: string; hidden?: boolean },
): S {
  const meta: ControlMeta = {
    type,
    typeOptions,
    default: common.default,
    label: common.label,
    section: common.section,
  };
  if (common.hidden === true) meta.hidden = true;
  (schema as unknown as Record<PropertyKey, unknown>)[CONTROL_META] = meta;
  return schema;
}

export function readControlMeta(schema: unknown): ControlMeta | undefined {
  if (typeof schema !== "object" || schema === null) return undefined;
  return (schema as Record<PropertyKey, unknown>)[CONTROL_META] as ControlMeta | undefined;
}

/** ≤4 options read as segmented buttons; more collapse into a dropdown. Shared with the Studio's panel (docs/contract.md §4). */
export function defaultSelectWidget(options: readonly string[]): "segmented" | "dropdown" {
  return options.length <= 4 ? "segmented" : "dropdown";
}

export function slider(
  typeOptions?: { min: number; max: number; step?: number },
  common?: CommonOptions<number>,
) {
  const c = commonOf("slider", common);
  const { min, max, step = 1 } = typeOptions ?? {};
  if (typeof min !== "number" || typeof max !== "number") {
    throw new Error("slider: type options must include min and max");
  }
  if (!(min <= max)) throw new Error(`slider: min ${min} is greater than max ${max}`);
  if (!(step > 0)) throw new Error(`slider: step must be positive, got ${step}`);
  const schema = z
    .number()
    .min(min)
    .max(max)
    .refine((v) => {
      const k = (v - min) / step;
      return Math.abs(k - Math.round(k)) * step < 1e-6;
    }, { message: `value must align to step ${step} from min ${min}` })
    .default(c.default);
  return withMeta(schema, "slider", { min, max, step }, c);
}

export function toggle(_typeOptions: undefined, common: CommonOptions<boolean>) {
  const c = commonOf("toggle", common);
  return withMeta(z.boolean().default(c.default), "toggle", {}, c);
}

export function color(_typeOptions: undefined, common: CommonOptions<string>) {
  const c = commonOf("color", common);
  const schema = z
    .string()
    .regex(HEX_COLOR, { message: "must be a #rrggbb hex color" })
    .default(c.default);
  return withMeta(schema, "color", {}, c);
}

export function text(
  typeOptions: { multiline?: boolean } | undefined,
  common: CommonOptions<string>,
) {
  const c = commonOf("text", common);
  const schema = z.string().default(c.default);
  return withMeta(schema, "text", { multiline: typeOptions?.multiline === true }, c);
}

export function select(
  typeOptions: { options: [string, ...string[]]; widget?: "segmented" | "dropdown" } | undefined,
  common: CommonOptions<string>,
) {
  const c = commonOf("select", common);
  const options = typeOptions?.options;
  if (!typeOptions || !Array.isArray(options) || options.length < 2) {
    throw new Error("select: type options must list at least two options");
  }
  const schema = z.enum(options).default(c.default);
  return withMeta(
    schema,
    "select",
    {
      options,
      widget: typeOptions.widget ?? defaultSelectWidget(options),
    },
    c,
  );
}

const FILL_COLOR_HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/;

const FILL_COLOR = z.object({
  kind: z.literal("color"),
  value: z.string().regex(FILL_COLOR_HEX, { message: "must be a #rrggbb or #rrggbbaa hex color" }),
});
const FILL_IMAGE = z.object({
  kind: z.literal("image"),
  value: z.string().regex(DATA_URL, { message: "must be an image data URL" }),
});

export function fill(_typeOptions: undefined, common: CommonOptions<Fill>) {
  const c = commonOf("fill", common);
  const schema = z
    .discriminatedUnion("kind", [FILL_COLOR, FILL_IMAGE])
    .default(c.default);
  return withMeta(schema, "fill", {}, c);
}

export function image(_typeOptions: undefined, common: ImageCommonOptions) {
  const base = z.string().regex(DATA_URL, { message: "must be an image data URL" });
  const schema = common.default !== undefined ? base.default(common.default) : base.optional();
  return withMeta(schema, "image", {}, stampedCommon("image", common));
}

export function multiImage(
  typeOptions: { max?: number } | undefined,
  common: MultiImageCommonOptions,
) {
  const { max } = typeOptions ?? {};
  if (max !== undefined && !(Number.isInteger(max) && max > 0)) {
    throw new Error(`multiImage: max must be a positive integer, got ${max}`);
  }
  const c = commonOf("multiImage", common);
  const schema = z
    .array(z.string().regex(DATA_URL, { message: "must be an image data URL" }))
    .max(max ?? Infinity, { message: `at most ${max} images` })
    .default(c.default);
  return withMeta(schema, "multiImage", max === undefined ? {} : { max }, c);
}

export function font(_typeOptions: undefined, common: CommonOptions<(typeof CURATED_FONTS)[number]>) {
  const c = commonOf("font", common);
  const schema = z.enum(CURATED_FONTS).default(c.default);
  return withMeta(schema, "font", {}, c);
}

// Shape shared by `seed` and `action` (docs/contract.md §4): the stored value
// is a non-negative integer, and `default` is required like every helper's.
function nonNegativeInt(defaultValue: number, noun: string) {
  return z
    .number()
    .int({ message: `${noun} must be an integer` })
    .min(0, { message: `${noun} must be non-negative` })
    .default(defaultValue);
}

export function seed(_typeOptions: undefined, common: CommonOptions<number>) {
  const c = commonOf("seed", common);
  // Stored value: the integer (what Presets save). Parsed value: the random
  // stream the Tool sees at this slot (docs/contract.md §4, §5).
  const schema = nonNegativeInt(c.default, "seed").transform((n) => seedrandom(String(n)));
  return withMeta(schema, "seed", {}, c);
}

// The panel button only increments; that a fresh Control starts at exactly 0
// is R4's business (docs/contract.md §4, §6), not the helper's.
export function action(_typeOptions: undefined, common: CommonOptions<number>) {
  const c = commonOf("action", common);
  return withMeta(nonNegativeInt(c.default, "action count"), "action", {}, c);
}
