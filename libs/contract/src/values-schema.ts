/**
 * The runtime zod schema over a Manifest's value set (docs/contract.md §4):
 * what a value slot accepts at runtime, built from a parsed Manifest's
 * descriptors. A seed slot parses to its seedrandom stream — stored values
 * stay the plain integers Presets save (docs/contract.md §5). Whether a
 * descriptor's DEFAULT is valid is validate R4's business, never this
 * module's.
 */

import { z } from "zod";
import seedrandom from "seedrandom";
import { CURATED_FONTS } from "./manifest-schema.js";
import type { ControlDescriptor, Fill } from "./tool.js";
import type { ParsedManifest } from "./manifest-schema.js";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const FILL_COLOR_HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/;
const DATA_URL = /^data:image\//;

/** What one Control's value slot holds at runtime: plain and serializable,
 * except a seed Control's slot, which carries its random stream. */
export type ControlValue<D extends ControlDescriptor = ControlDescriptor> = D extends {
  type: "seed";
}
  ? () => number
  : D extends { type: "toggle" }
    ? boolean
    : D extends { type: "fill" }
      ? Fill
      : D extends { type: "multiImage" }
        ? string[]
        : D extends { type: "image" }
          ? string | undefined
          : D extends { type: "slider" | "action" }
            ? number
            : string;

function buildValueSchema(descriptor: ControlDescriptor): z.ZodType {
  switch (descriptor.type) {
    case "slider": {
      const step = descriptor.step ?? 1;
      return z
        .number()
        .min(descriptor.min)
        .max(descriptor.max)
        .refine((v) => {
          const k = (v - descriptor.min) / step;
          return Math.abs(k - Math.round(k)) * step < 1e-6;
        }, { message: `value must align to step ${step} from min ${descriptor.min}` });
    }
    case "toggle":
      return z.boolean();
    case "color":
      return z.string().regex(HEX_COLOR, { message: "must be a #rrggbb hex color" });
    case "text":
      return z.string();
    case "select":
      return z.enum(descriptor.options);
    case "fill":
      return z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("color"),
          value: z.string().regex(FILL_COLOR_HEX, { message: "must be a #rrggbb or #rrggbbaa hex color" }),
        }),
        z.object({
          kind: z.literal("image"),
          value: z.string().regex(DATA_URL, { message: "must be an image data URL" }),
        }),
      ]);
    case "image":
      return z.string().regex(DATA_URL, { message: "must be an image data URL" }).optional();
    case "font":
      return z.enum(CURATED_FONTS);
    case "seed":
      return z
        .number()
        .int({ message: "seed must be an integer" })
        .min(0, { message: "seed must be non-negative" })
        .transform(seedStreamOf);
    case "action":
      return z
        .number()
        .int({ message: "action count must be an integer" })
        .min(0, { message: "action count must be non-negative" });
    case "multiImage": {
      const images = z.array(z.string().regex(DATA_URL, { message: "must be an image data URL" }));
      // max omitted: the panel shows no limit, so the schema sets none.
      return descriptor.max === undefined
        ? images
        : images.max(descriptor.max, { message: `at most ${descriptor.max} images` });
    }
  }
}

/** The random stream a seed slot parses to — the one seed transform, shared
 * with the Studio's per-frame values view (docs/contract.md §5). */
export function seedStreamOf(n: number): () => number {
  return seedrandom(String(n));
}

/** The zod schema for ONE Control's value slot. */
export function controlValueSchema<D extends ControlDescriptor>(descriptor: D): z.ZodType<ControlValue<D>> {
  return buildValueSchema(descriptor) as z.ZodType<ControlValue<D>>;
}

/** The zod schema over the whole value set, each slot keyed by Control id.
 * Slot types stay wide here: precise per-slot typing comes from the
 * hand-written Values interface in the Tool's tool.ts. */
export function valuesSchemaOf(manifest: ParsedManifest): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodType> = {};
  for (const descriptor of manifest.controls) {
    shape[descriptor.id] = controlValueSchema(descriptor);
  }
  return z.object(shape);
}
