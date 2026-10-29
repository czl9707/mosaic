/**
 * The Manifest as a data file (manifest.json) and its meta-schema:
 * STRUCTURE only — known Control types, required fields present, sane type
 * options, duplicate ids, no unknown fields. Whether a default VALUE is valid
 * for its type is validate R4's business, never this module's.
 */

import { z } from "zod";
import type { ControlDescriptor } from "./tool.js";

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

export interface ParsedManifest {
  name?: string;
  kind?: "static" | "motion";
  /** Panel order is array order. */
  controls: ControlDescriptor[];
}

/** The Manifest's one filename on disk (docs/contract.md §1). */
export const MANIFEST_FILENAME = "manifest.json";

export type ManifestIssue = { path: string; message: string };
export type ParsedManifestResult =
  | { ok: true; manifest: ParsedManifest }
  | { ok: false; issues: ManifestIssue[] };

const label = z.string().min(1);
// Section is presentation grouping; whitespace-only names no panel group.
const section = z.string().refine((s) => s.trim().length > 0, { message: "section must be non-empty" });
const hidden = z.boolean().optional();

// `default` is required on every descriptor except `image` (none): with
// z.unknown() a MISSING key already fails the shape (zod v4 treats it as
// nonoptional), so only the image variant declares it optional.
const common = {
  id: z.string(),
  default: z.unknown(),
  label,
  section,
  hidden,
};

// strictObject: no fields beyond the descriptor shape survive, per the
// meta-schema's structure-only remit.
const plainControl = (type: "toggle" | "color" | "fill" | "font" | "seed" | "action") =>
  z.strictObject({ ...common, type: z.literal(type) });

const controlUnion = z.discriminatedUnion("type", [
  z.strictObject({
    ...common,
    type: z.literal("slider"),
    min: z.number(),
    max: z.number(),
    step: z.number().positive().optional(),
  }).check((ctx) => {
    const { min, max } = ctx.value;
    if (!(min <= max)) ctx.issues.push({ code: "custom", input: ctx.value, message: `slider: min ${min} is greater than max ${max}` });
  }),
  plainControl("toggle"),
  plainControl("color"),
  z.strictObject({
    ...common,
    type: z.literal("text"),
    multiline: z.boolean().optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("select"),
    options: z.array(z.string()).min(2, { message: "select: at least two options are required" }),
    widget: z.enum(["segmented", "dropdown"]).optional(),
  }),
  plainControl("fill"),
  z.strictObject({
    ...common,
    type: z.literal("image"),
    // The one descriptor whose default may be omitted (none), per §4.
    default: z.unknown().optional(),
  }),
  plainControl("font"),
  plainControl("seed"),
  plainControl("action"),
  z.strictObject({
    ...common,
    type: z.literal("multiImage"),
    max: z.number().int().positive().optional(),
  }),
]);

// `name` and `kind` are not judged: absent — or anything else — means the
// host's fallbacks (docs/contract.md §2), so a non-string never fails the
// whole Manifest.
const manifestSchema = z.object({
  name: z.unknown().optional(),
  kind: z.unknown().optional(),
  controls: z.array(controlUnion),
});

export function parseManifest(data: unknown): ParsedManifestResult {
  const parsed = manifestSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    };
  }
  // The schema deliberately does not judge `name`/`kind`; normalize them to
  // the ParsedManifest type's truth here, once — absent, or the host's
  // fallbacks decide (docs/contract.md §2). Consumers never re-guard.
  const raw = parsed.data as { name?: unknown; kind?: unknown; controls: ControlDescriptor[] };
  const manifest: ParsedManifest = {
    name: typeof raw.name === "string" && raw.name.trim().length > 0 ? raw.name.trim() : undefined,
    kind: raw.kind === "static" || raw.kind === "motion" ? raw.kind : undefined,
    controls: raw.controls,
  };
  const seen = new Set<string>();
  for (const control of manifest.controls) {
    if (seen.has(control.id)) {
      return {
        ok: false,
        issues: [
          {
            path: `controls.${control.id}`,
            message: `duplicate Control id "${control.id}"`,
          },
        ],
      };
    }
    seen.add(control.id);
  }
  return { ok: true, manifest };
}
