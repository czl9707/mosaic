/**
 * The public `blocks/tool` module: what a Tool's `tool.ts` imports.
 * Specified by docs/contract.md.
 */

import { z } from "zod";

export {
  slider,
  toggle,
  color,
  text,
  select,
  fill,
  image,
  font,
  seed,
  CURATED_FONTS,
  CONTROL_META,
  readControlMeta,
  type ControlType,
  type ControlMeta,
  type CommonOptions,
  type ImageCommonOptions,
  type Fill,
} from "./control.js";

export { z };

/** Everything a Tool's render entry receives to draw one frame. */
export interface Frame<Values = any> {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Seconds since the Tool started rendering. */
  time: number;
  /** The Tool's random source, derived from its Seed Control when it has one. */
  random: () => number;
  values: Values;
}
