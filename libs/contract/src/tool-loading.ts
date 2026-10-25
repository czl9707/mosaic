/**
 * Loading a Tool into a host (docs/studio.md §3, §5): a ToolSource becomes a
 * LoadedTool — validate findings, the Manifest, the render entry — and the
 * Manifest becomes panel structure (docs/contract.md §4). What a host like
 * the CLI app needs; nothing here is part of a Tool's tool.ts.
 */

import { defaultSelectWidget, readControlMeta } from "./tool-registry.js";
import type { ControlMeta, RenderArgs, ToolModule, ToolSource } from "./tool.js";
import { validateTool, type ValidationFinding } from "./validate.js";

export type ControlValues = Record<string, unknown>;

/** A Tool as a host holds it. Filesystem-free: where the Tool came from is
 * the caller's concern; `name` is display identity only. */
export interface LoadedTool {
  name: string;
  findings: ValidationFinding[];
  /** The Manifest, keyed by Control id in declaration order. */
  controls: Record<string, ControlMeta>;
  /** Present when tool.ts loaded, findings or not; absent when it failed to load. */
  render?: (args: RenderArgs) => void;
}

// A Manifest whose entries are not helper-declared cannot become panel rows.
// Its rule is R2 — validate reported it too; the loader must not re-label it R1.
class MetadataError extends Error {
  constructor(
    readonly control: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

// The packaged Manifest exposes the zod shape; helper metadata rides
// Symbol.for on each property (docs/contract.md §4).
function controlsFromModule(
  mod: Record<string, unknown>,
): Record<string, ControlMeta> {
  const shape = (mod.controls as { shape: Record<string, unknown> }).shape;
  const controls: Record<string, ControlMeta> = {};
  for (const [id, prop] of Object.entries(shape)) {
    const meta = readControlMeta(prop);
    if (meta === undefined) {
      throw new MetadataError(
        id,
        `Control "${id}" is not declared with a Blocks control helper`,
      );
    }
    controls[id] = meta;
  }
  return controls;
}

/**
 * Load a Tool from a ToolSource. Findings are advisory (§5): the Tool
 * renders whenever its module loads. Contract §7 — a broken Tool is data,
 * never a crash: load failure is an R1 finding, a non-function default
 * export is R3 (validate's finding; render is simply absent), and neither
 * throws. The Manifest is kept even when render is missing.
 */
export async function loadTool(name: string, source: ToolSource): Promise<LoadedTool> {
  let mod: Record<string, unknown>;
  try {
    mod = (await source.loadModule()) as Record<string, unknown>;
  } catch (err) {
    return {
      name,
      findings: [
        { rule: "R1", message: `tool.ts failed to load: ${String(err)}` },
      ],
      controls: {},
    };
  }

  // One module evaluation: the module loaded here is validate's too.
  const findings = validateTool(source.source, mod as ToolModule);

  let controls: Record<string, ControlMeta> = {};
  try {
    controls = controlsFromModule(mod);
  } catch (err) {
    if (!(err instanceof MetadataError)) throw err;
    findings.push({ rule: "R2", control: err.control, message: err.message });
  }

  const render =
    typeof mod.default === "function"
      ? (mod.default as (args: RenderArgs) => void)
      : undefined;
  return { name, findings, controls, render };
}

/**
 * Resolved Controls over the Manifest (docs/contract.md §4): one Control's
 * open-ended typeOptions narrowed to what a renderer needs, controls grouped
 * by Section in first-appearance order, hidden Controls omitted. Grouping is
 * display metadata only — values stay flat.
 */

export type ResolvedControl =
  | {
      kind: "slider";
      id: string;
      label: string;
      min: number;
      max: number;
      step: number;
    }
  | { kind: "toggle"; id: string; label: string }
  | { kind: "color"; id: string; label: string }
  | { kind: "text"; id: string; label: string; multiline: boolean }
  | {
      kind: "select";
      id: string;
      label: string;
      options: string[];
      widget: "segmented" | "dropdown";
    }
  | { kind: "fill"; id: string; label: string }
  | { kind: "image"; id: string; label: string }
  | { kind: "font"; id: string; label: string }
  | { kind: "seed"; id: string; label: string };

export type ControlSection = { name: string; controls: ResolvedControl[] };

// Helper typeOptions are open-ended; narrow each field at the edge, failing
// fast on what a renderer cannot handle.
export function resolveControl(id: string, meta: ControlMeta): ResolvedControl {
  const { type, typeOptions } = meta;
  switch (type) {
    case "slider": {
      const { min, max, step } = typeOptions;
      if (typeof min !== "number" || typeof max !== "number") {
        throw new Error(`slider "${meta.label}": missing min or max`);
      }
      return {
        kind: "slider",
        id,
        label: meta.label,
        min,
        max,
        step: typeof step === "number" ? step : 1,
      };
    }
    case "toggle":
      return { kind: "toggle", id, label: meta.label };
    case "color":
      return { kind: "color", id, label: meta.label };
    case "text":
      return {
        kind: "text",
        id,
        label: meta.label,
        multiline: typeOptions.multiline === true,
      };
    case "select": {
      const options = typeOptions.options;
      if (!Array.isArray(options)) {
        throw new Error(`select "${meta.label}": missing options`);
      }
      const widget = typeOptions.widget;
      return {
        kind: "select",
        id,
        label: meta.label,
        options: options.map(String),
        widget:
          widget === "segmented" || widget === "dropdown"
            ? widget
            : defaultSelectWidget(options),
      };
    }
    case "fill":
      return { kind: "fill", id, label: meta.label };
    case "image":
      return { kind: "image", id, label: meta.label };
    case "font":
      return { kind: "font", id, label: meta.label };
    case "seed":
      return { kind: "seed", id, label: meta.label };
  }
}

export function controlSections(
  controls: Record<string, ControlMeta>,
): ControlSection[] {
  const sections: ControlSection[] = [];
  for (const [id, meta] of Object.entries(controls)) {
    if (meta.hidden) continue;
    const resolved = resolveControl(id, meta);
    let section = sections.find((s) => s.name === meta.section);
    if (!section) {
      section = { name: meta.section, controls: [] };
      sections.push(section);
    }
    section.controls.push(resolved);
  }
  return sections;
}
