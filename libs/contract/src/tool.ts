/**
 * The Contract's interfaces (docs/contract.md): what a Tool's module is
 * shaped like, and what one Control is. Types only — the authoring helpers
 * live in blocks/tool-registry, validation in blocks/validate, and loading
 * in blocks/tool-loading.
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
  | "seed";

/** What the registry stamps onto every declared Control; what validate (R2)
 * and the panel read the Manifest through. */
export interface ControlMeta {
  type: ControlType;
  typeOptions: Record<string, unknown>;
  default: unknown;
  label: string;
  /** Panel order is first appearance. */
  section: string;
  /** Not user-editable: pinned to default, omitted from the panel. */
  hidden?: boolean;
}

export interface CommonOptions<T> {
  default: T;
  label: string;
  section: string;
  /** Not user-editable: pinned to default, omitted from the panel. */
  hidden?: boolean;
}

export type ImageCommonOptions = Omit<CommonOptions<string>, "default"> & { default?: string };

/** A Fill Control's value: a solid color or an image data URL. */
export type Fill =
  | { kind: "color"; value: string }
  | { kind: "image"; value: string };

/** Everything a Tool's render entry receives to draw one frame. */
export interface RenderArgs<Values = any> {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Seconds since the Tool started rendering. */
  time: number;
  /** The Tool's random source, derived from its Seed Control when it has one. */
  random: () => number;
  values: Values;
}

/** The shape a Tool's `tool.ts` module must have (docs/contract.md §2):
 * exactly two contract exports — the Manifest and the render entry. Both
 * optional here: a module missing either is exactly what validate reports. */
export interface ToolModule {
  controls?: unknown;
  default?: unknown;
}

/** How a Tool's source text and evaluated module are obtained. The seam
 * every consumer of Tool code crosses; one adapter per environment
 * (docs/studio.md §2). */
export interface ToolSource {
  source: string;
  loadModule: () => Promise<Record<string, unknown>>;
}
