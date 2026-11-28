import { compileClosedLoop, type GridCircle } from "./engine/loop.ts";
import { computeGridRules } from "./engine/grid.ts";
import { canvasPalette } from "../../components/canvas-theme.ts";
import type { StyledPath } from "./engine/paths-store.ts";

/** Builds the standalone SVG document: the reference rules grid behind one
 * closed <path> per visible path, cropped to the grid plus padding. */
export function buildExportSvg(paths: StyledPath[], circles: GridCircle[]): string {
  if (circles.length === 0 || paths.length === 0) {
    throw new Error("nothing to export: no paths or no grid");
  }

  const pad = circles[0].r + 24;
  const minX = circles[0].x - pad;
  const minY = circles[0].y - pad;
  const maxX = circles[circles.length - 1].x + pad;
  const maxY = circles[circles.length - 1].y + pad;
  const vbW = (maxX - minX).toFixed(2);
  const vbH = (maxY - minY).toFixed(2);

  const rules = computeGridRules(circles);
  const guide = canvasPalette().guide;
  const ruleElements = [
    ...rules.xs.map((x) => `  <line x1="${x.toFixed(2)}" y1="${minY.toFixed(2)}" x2="${x.toFixed(2)}" y2="${maxY.toFixed(2)}" />`),
    ...rules.ys.map((y) => `  <line x1="${minX.toFixed(2)}" y1="${y.toFixed(2)}" x2="${maxX.toFixed(2)}" y2="${y.toFixed(2)}" />`),
  ].join("\n");

  const pathElements = paths
    .filter((p) => p.visible && p.nodes.length >= 2)
    .map((p) => {
      const compiled = compileClosedLoop(p.nodes, circles);
      if (!compiled.valid) return "";
      const fill = p.fillEnabled ? p.fill : "none";
      const stroke = p.strokeEnabled ? p.stroke : "none";
      const sw = p.strokeEnabled ? p.strokeWidth : 0;
      return `  <path id="${p.id}" d="${compiled.d}" fill="${fill}" fill-rule="nonzero" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`;
    })
    .filter(Boolean)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${vbW} ${vbH}" width="${vbW}" height="${vbH}">
  <g id="grid-rules" stroke="${guide}" stroke-width="1">
${ruleElements}
  </g>
${pathElements}
</svg>`;
}
