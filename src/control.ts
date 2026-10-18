import { z } from "zod";

/**
 * The nine Contract control helpers. Each has one signature,
 * `helper(typeOptions?, commonOptions?)`, and returns a zod schema carrying
 * Blocks metadata under CONTROL_META; the metadata is what `validate` (R2) and
 * the Viewer's panel generator read the Manifest through.
 */

/** Property key a helper attaches its ControlMeta under. */
export const CONTROL_META = Symbol("blocks.control");

export type ControlType =
  | "slider"
  | "toggle"
  | "color"
  | "text"
  | "select"
  | "fill"
  | "image"
  | "font"
  | "seed";

export interface ControlMeta {
  type: ControlType;
  typeOptions: Record<string, unknown>;
  default: unknown;
  label: string;
  /** Not user-editable: pinned to default, omitted from the panel. */
  hidden?: boolean;
}

export interface CommonOptions<T> {
  default: T;
  label: string;
  /** Not user-editable: pinned to default, omitted from the panel. */
  hidden?: boolean;
}

export type ImageCommonOptions = Omit<CommonOptions<string>, "default"> & { default?: string };
// `label` survives the Omit and stays required; only `default` is optional.

/** Slice-one curated font list; the Viewer's picker offers exactly these. */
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

const HEX_COLOR = /^#[0-9a-f]{6}$/;
const DATA_URL = /^data:image\//;

function commonOf<T>(type: ControlType, common?: CommonOptions<T>): CommonOptions<T> {
  if (typeof common !== "object" || common === null || !("default" in common)) {
    throw new Error(`${type}: common options must include a default`);
  }
  if (typeof common.label !== "string" || common.label.length === 0) {
    throw new Error(`${type}: common options must include a non-empty label`);
  }
  return common;
}

function withMeta<S extends z.ZodType>(
  schema: S,
  type: ControlType,
  typeOptions: Record<string, unknown>,
  common: { default?: unknown; label: string; hidden?: boolean },
): S {
  const meta: ControlMeta = { type, typeOptions, default: common.default, label: common.label };
  if (common.hidden === true) meta.hidden = true;
  (schema as unknown as Record<PropertyKey, unknown>)[CONTROL_META] = meta;
  return schema;
}

/** Read a schema's Blocks metadata; undefined when it is not a helper-built Control. */
export function readControlMeta(schema: unknown): ControlMeta | undefined {
  if (typeof schema !== "object" || schema === null) return undefined;
  return (schema as Record<PropertyKey, unknown>)[CONTROL_META] as ControlMeta | undefined;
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
      widget: typeOptions.widget ?? (options.length <= 4 ? "segmented" : "dropdown"),
    },
    c,
  );
}

export type Fill =
  | { kind: "none" }
  | { kind: "color"; value: string }
  | { kind: "image"; value: string };

const FILL_COLOR = z.object({
  kind: z.literal("color"),
  value: z.string().regex(HEX_COLOR, { message: "must be a #rrggbb hex color" }),
});
const FILL_IMAGE = z.object({
  kind: z.literal("image"),
  value: z.string().regex(DATA_URL, { message: "must be an image data URL" }),
});

export function fill(_typeOptions: undefined, common: CommonOptions<Fill>) {
  const c = commonOf("fill", common);
  const schema = z
    .discriminatedUnion("kind", [z.object({ kind: z.literal("none") }), FILL_COLOR, FILL_IMAGE])
    .default(c.default);
  return withMeta(schema, "fill", {}, c);
}

export function image(_typeOptions: undefined, common: ImageCommonOptions) {
  const base = z.string().regex(DATA_URL, { message: "must be an image data URL" });
  const schema = common.default !== undefined ? base.default(common.default) : base.optional();
  return withMeta(schema, "image", {}, common);
}

export function font(_typeOptions: undefined, common: CommonOptions<(typeof CURATED_FONTS)[number]>) {
  const c = commonOf("font", common);
  const schema = z.enum(CURATED_FONTS).default(c.default);
  return withMeta(schema, "font", {}, c);
}

export function seed(_typeOptions: undefined, common: CommonOptions<number>) {
  const c = commonOf("seed", common);
  const schema = z
    .number()
    .int({ message: "seed must be an integer" })
    .min(0, { message: "seed must be non-negative" })
    .default(c.default);
  return withMeta(schema, "seed", {}, c);
}
