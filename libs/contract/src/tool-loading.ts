/**
 * Loading a Tool into a host (docs/studio.md §3, §5): a ToolSource plus the
 * Tool's Manifest data become a LoadedTool — validate findings, the
 * Manifest's descriptors, the render entry — and the Manifest becomes panel
 * structure (docs/contract.md §4). What a host like the CLI app needs;
 * nothing here is part of a Tool's tool.ts.
 */

import { parseManifest, type ParsedManifest } from "./manifest-schema.js";
import type { ControlDescriptor, RenderArgs, ToolModule, ToolSource } from "./tool.js";
import { manifestFindings, validateTool, type ValidationFinding } from "./validate.js";

/** ≤4 options read as segmented buttons; more collapse into a dropdown
 * (docs/contract.md §4). */
function defaultSelectWidget(options: readonly string[]): "segmented" | "dropdown" {
  return options.length <= 4 ? "segmented" : "dropdown";
}

export type ControlValues = Record<string, unknown>;

/** A Tool as a host holds it. Filesystem-free: where the Tool came from is
 * the caller's concern; `name` is identity (the Tool directory's name);
 * `displayName` is what the UI shows — the Manifest's `name` when it is a
 * usable string, `name` otherwise (docs/contract.md §2). */
export interface LoadedTool {
  name: string;
  displayName: string;
  findings: ValidationFinding[];
  /** docs/contract.md §2 — anything but "static" loads as "motion". */
  kind: "static" | "motion";
  /** The Manifest's Control descriptors, array order = panel order. */
  controls: ControlDescriptor[];
  /** Present when tool.ts loaded, findings or not; absent when it failed to load. */
  render?: (args: RenderArgs) => void;
}

function displayNameOf(name: string, manifest: ParsedManifest | undefined): string {
  const display = manifest?.name;
  if (typeof display === "string" && display.trim().length > 0) return display.trim();
  return name;
}

export async function loadTool(
  name: string,
  source: ToolSource,
  manifestData: unknown,
): Promise<LoadedTool> {
  let mod: Record<string, unknown>;
  try {
    mod = (await source.loadModule()) as Record<string, unknown>;
  } catch (err) {
    // The Manifest is judged as data even without a loadable module
    // (docs/contract.md §6): a broken tool.ts must not hide a broken
    // manifest.json.
    return {
      name,
      displayName: name,
      findings: [
        { rule: "R1", message: `tool.ts failed to load: ${String(err)}` },
        ...manifestFindings(manifestData),
      ],
      controls: [],
      kind: "motion",
    };
  }

  // One module evaluation: the module loaded here is validate's too.
  const findings = validateTool(source.source, mod as ToolModule, manifestData);

  const parsed = parseManifest(manifestData);
  const manifest = parsed.ok ? parsed.manifest : undefined;

  const render =
    typeof mod.default === "function"
      ? (mod.default as (args: RenderArgs) => void)
      : undefined;
  return {
    name,
    displayName: displayNameOf(name, manifest),
    findings,
    kind: manifest?.kind === "static" ? "static" : "motion",
    controls: manifest?.controls ?? [],
    render,
  };
}

/**
 * Resolved Controls over the Manifest (docs/contract.md §4): one Control's
 * open-ended typeOptions narrowed to what a renderer needs — the panel's only
 * per-Control shape, storage layout included only as the hidden flag. Grouped
 * by Section in first-appearance order; grouping is display metadata only,
 * values stay flat. Hiding is a flag on the Resolution, not an omission:
 * edit mode shows hidden Controls in place, and filtering them out of the
 * normal panel is the renderer's call.
 */

export type ResolvedControl =
  | {
      kind: "slider";
      id: string;
      label: string;
      hidden: boolean;
      min: number;
      max: number;
      step: number;
    }
  | { kind: "toggle"; id: string; label: string; hidden: boolean }
  | { kind: "color"; id: string; label: string; hidden: boolean }
  | { kind: "text"; id: string; label: string; hidden: boolean; multiline: boolean }
  | {
      kind: "select";
      id: string;
      label: string;
      hidden: boolean;
      options: string[];
      widget: "segmented" | "dropdown";
    }
  | { kind: "fill"; id: string; label: string; hidden: boolean }
  | { kind: "image"; id: string; label: string; hidden: boolean }
  | { kind: "font"; id: string; label: string; hidden: boolean }
  | { kind: "seed"; id: string; label: string; hidden: boolean }
  | { kind: "action"; id: string; label: string; hidden: boolean }
  | { kind: "multiImage"; id: string; label: string; hidden: boolean; max: number | null };

export type ControlSection = { name: string; controls: ResolvedControl[] };

// A Manifest is data parsed at runtime; the narrowing below guards what a
// renderer cannot handle, failing fast instead of emitting broken panel rows.
export function resolveControl(id: string, descriptor: ControlDescriptor): ResolvedControl {
  switch (descriptor.type) {
    case "slider": {
      const { min, max, step } = descriptor;
      if (typeof min !== "number" || typeof max !== "number") {
        throw new Error(`slider "${descriptor.label}": missing min or max`);
      }
      return {
        kind: "slider",
        id,
        label: descriptor.label,
        hidden: descriptor.hidden === true,
        min,
        max,
        step: typeof step === "number" ? step : 1,
      };
    }
    case "toggle":
      return { kind: "toggle", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "color":
      return { kind: "color", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "text":
      return {
        kind: "text",
        id,
        label: descriptor.label,
        hidden: descriptor.hidden === true,
        multiline: descriptor.multiline === true,
      };
    case "select": {
      const options = descriptor.options;
      if (!Array.isArray(options)) {
        throw new Error(`select "${descriptor.label}": missing options`);
      }
      const widget = descriptor.widget;
      return {
        kind: "select",
        id,
        label: descriptor.label,
        hidden: descriptor.hidden === true,
        options: options.map(String),
        widget:
          widget === "segmented" || widget === "dropdown"
            ? widget
            : defaultSelectWidget(options),
      };
    }
    case "fill":
      return { kind: "fill", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "image":
      return { kind: "image", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "font":
      return { kind: "font", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "seed":
      return { kind: "seed", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "action":
      return { kind: "action", id, label: descriptor.label, hidden: descriptor.hidden === true };
    case "multiImage": {
      const { max } = descriptor;
      if (max !== undefined && typeof max !== "number") {
        throw new Error(`multiImage "${descriptor.label}": max must be a number`);
      }
      return {
        kind: "multiImage",
        id,
        label: descriptor.label,
        hidden: descriptor.hidden === true,
        max: max ?? null,
      };
    }
    default: {
      const stray = descriptor as { label: unknown; type: string };
      throw new Error(`control "${String(stray.label)}": no panel resolution for type "${stray.type}"`);
    }
  }
}

export function controlSections(
  controls: ControlDescriptor[],
): ControlSection[] {
  const sections: ControlSection[] = [];
  for (const descriptor of controls) {
    const resolved = resolveControl(descriptor.id, descriptor);
    let section = sections.find((s) => s.name === descriptor.section);
    if (!section) {
      section = { name: descriptor.section, controls: [] };
      sections.push(section);
    }
    section.controls.push(resolved);
  }
  return sections;
}
