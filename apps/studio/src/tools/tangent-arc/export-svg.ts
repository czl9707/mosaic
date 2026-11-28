import { compileClosedLoop, type GridCircle } from "./engine/loop.ts";
import { computeGridRules } from "./engine/grid.ts";
import { canvasPalette } from "../../components/canvas-theme.ts";
import type { StyledPath } from "./engine/paths-store.ts";
import {
  computeHairlineMarks,
  HAIRLINE_KNOB_R,
} from "./hairline.ts";

/** Builds the standalone SVG document: the reference rules grid behind one
 * closed <path> per visible path, with the draft hairline overlay when
 * enabled, cropped to the grid plus padding. */
export function buildExportSvg(
  paths: StyledPath[],
  circles: GridCircle[],
  draftHairline = false,
): string {
  if (circles.length === 0 || paths.length === 0) {
    throw new Error("nothing to export: no paths or no grid");
  }

  // The number badges reach r + leader + 2·knob radius from a grid-edge
  // circle's center; widen the crop so they survive.
  const pad = circles[0].r + 24 + (draftHairline ? 20 : 0);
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

  const palette = canvasPalette();
  const ink = palette.ink;
  const background = palette.background;
  const hairlineMarks = draftHairline
    ? computeHairlineMarks(
        paths.filter((p) => p.visible).map((p) => p.nodes),
        circles,
      )
    : [];
  const hairlineElements = hairlineMarks
    .map((m) => {
      const rimX = m.circle.x + Math.cos(m.angle) * m.circle.r;
      const rimY = m.circle.y + Math.sin(m.angle) * m.circle.r;
      const f = (v: number) => v.toFixed(2);
      return `  <g id="hairline-${m.index}">
    <circle cx="${f(m.circle.x)}" cy="${f(m.circle.y)}" r="${f(m.circle.r)}" fill="none" />
    <line x1="${f(m.circle.x - 3)}" y1="${f(m.circle.y)}" x2="${f(m.circle.x + 3)}" y2="${f(m.circle.y)}" />
    <line x1="${f(m.circle.x)}" y1="${f(m.circle.y - 3)}" x2="${f(m.circle.x)}" y2="${f(m.circle.y + 3)}" />
    <line x1="${f(rimX)}" y1="${f(rimY)}" x2="${f(m.lineEnd.x)}" y2="${f(m.lineEnd.y)}" />
    <circle cx="${f(m.knobCenter.x)}" cy="${f(m.knobCenter.y)}" r="${f(HAIRLINE_KNOB_R)}" fill="${background}" />
    <text x="${f(m.knobCenter.x)}" y="${f(m.knobCenter.y)}" font-size="6.5" text-anchor="middle" dominant-baseline="central" fill="${ink}" fill-opacity="0.6">${m.index}</text>
  </g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${vbW} ${vbH}" width="${vbW}" height="${vbH}">
  <g id="grid-rules" stroke="${guide}" stroke-width="1">
${ruleElements}
  </g>
${pathElements}
  <g id="draft-hairlines" stroke="${ink}" stroke-opacity="0.4" stroke-width="0.75" fill="none">
${hairlineElements}
  </g>
</svg>`;
}
