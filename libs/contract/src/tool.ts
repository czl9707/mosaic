/**
 * The Contract's interfaces (docs/contract.md): what a Tool's module is
 * shaped like, and what one Control is. Types only — the Manifest's
 * meta-schema lives in mosaic/manifest-schema, panel edit operations in
 * mosaic/manifest-edit, validation in mosaic/validate, and loading in
 * mosaic/tool-loading.
 */

/** The kinds of Control a panel knows how to render. */
export type ControlType =
  | "slider"
  | "toggle"
  | "color"
  | "text"
  | "select"
  | "fill"
  | "image"
  | "font"
  | "seed"
  | "action"
  | "multiImage";

/** A Fill Control's value: a solid color or an image data URL. */
export type Fill =
  | { kind: "color"; value: string }
  | { kind: "image"; value: string };

/** One Control as a Manifest data file (manifest.json) declares it: the
 * descriptor shape parseManifest reads. Array order is panel order.
 * Type options sit flat on the descriptor, not nested. */
export interface SliderDescriptor {
  id: string;
  type: "slider";
  min: number;
  max: number;
  step?: number;
  default: number;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface ToggleDescriptor {
  id: string;
  type: "toggle";
  default: boolean;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface ColorDescriptor {
  id: string;
  type: "color";
  default: string;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface TextDescriptor {
  id: string;
  type: "text";
  multiline?: boolean;
  default: string;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface SelectDescriptor {
  id: string;
  type: "select";
  options: string[];
  widget?: "segmented" | "dropdown";
  default: string;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface FillDescriptor {
  id: string;
  type: "fill";
  default: Fill;
  label: string;
  section: string;
  hidden?: boolean;
}

/** `image` is the one descriptor whose `default` may be omitted (none), per §4. */
export interface ImageDescriptor {
  id: string;
  type: "image";
  default?: string;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface FontDescriptor {
  id: string;
  type: "font";
  default: string;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface SeedDescriptor {
  id: string;
  type: "seed";
  default: number;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface ActionDescriptor {
  id: string;
  type: "action";
  default: number;
  label: string;
  section: string;
  hidden?: boolean;
}

export interface MultiImageDescriptor {
  id: string;
  type: "multiImage";
  max?: number;
  default: string[];
  label: string;
  section: string;
  hidden?: boolean;
}

export type ControlDescriptor =
  | SliderDescriptor
  | ToggleDescriptor
  | ColorDescriptor
  | TextDescriptor
  | SelectDescriptor
  | FillDescriptor
  | ImageDescriptor
  | FontDescriptor
  | SeedDescriptor
  | ActionDescriptor
  | MultiImageDescriptor;

/** Everything a Tool's render entry receives to draw one frame. Randomness
 * arrives only through `seed` Control slots in `values` (docs/contract.md §5). */
export interface RenderArgs<Values = any> {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Seconds since the Tool started rendering. */
  time: number;
  values: Values;
}

/** The shape a Tool's `tool.ts` module must have (docs/contract.md §2): the
 * render entry as the default export. `controls` is legacy surface — the
 * Manifest moved to manifest.json, and a module still exporting it is an R2
 * finding. All optional here: a module missing the render entry is exactly
 * what validate reports. */
export interface ToolModule {
  controls?: unknown;
  default?: unknown;
}

/** One Tool load: the raw source text and the evaluated module, always from
 * the same file version. The seam every consumer of Tool code crosses; one
 * adapter per environment (docs/studio.md §2), all IO inside `load` so a
 * failure surfaces as validate's R1, never at construction. */
export interface ToolSourceLoad {
  source: string;
  mod: Record<string, unknown>;
}

export interface ToolSource {
  load: () => Promise<ToolSourceLoad>;
}
