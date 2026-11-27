import type { PathStyle } from "./engine/paths-store.ts";

/** Canvas palette — warm paper ground, ink lines, marigold accents. */
export const CANVAS = {
  background: "#faf9f5",
  dot: "#e3dfd4",
  guide: "#e8e4da",
  circleIdleStroke: "#cfcac0",
  circleIdleFill: "rgba(255, 255, 255, 0.55)",
  circleHotStroke: "#e0873a",
  circleHotFill: "rgba(224, 135, 58, 0.07)",
  accent: "#e0873a",
  rope: "#b3402e",
  ink: "#332f26",
} as const;

/** Preset style per new path, cycling in creation order. */
export const PATH_PRESETS: PathStyle[] = [
  { fill: "#332f26", fillEnabled: true, stroke: "#332f26", strokeEnabled: false, strokeWidth: 2.5 },
  { fill: "#faf9f5", fillEnabled: true, stroke: "#332f26", strokeEnabled: true, strokeWidth: 2 },
  { fill: "#e0873a", fillEnabled: true, stroke: "#8a5220", strokeEnabled: false, strokeWidth: 2.5 },
  { fill: "#c25e3a", fillEnabled: true, stroke: "#7a3a20", strokeEnabled: false, strokeWidth: 2.5 },
  { fill: "#7a8450", fillEnabled: true, stroke: "#4d5230", strokeEnabled: false, strokeWidth: 2.5 },
  { fill: "#8a5a7a", fillEnabled: true, stroke: "#55374b", strokeEnabled: false, strokeWidth: 2.5 },
];

export function presetFor(pathNumber: number): PathStyle {
  return PATH_PRESETS[(pathNumber - 1) % PATH_PRESETS.length];
}
