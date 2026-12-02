import { compileClosedLoop, type GridCircle } from "./engine/loop.ts";
import { hasStroke, type StyledPath } from "./engine/paths-store.ts";
import { resolveInk } from "../../components/canvas-theme.ts";
import {
  BUBBLE_LEADER,
  BUBBLE_R,
  computePathReference,
} from "./reference.ts";

export interface ReferenceExportOptions {
  draftHairline: boolean;
  referenceBubbles: boolean;
  hairlineColor: string;
  /** Resolved concrete color; when set, painted as a full-bleed rect so
   * raster exports and viewers show the same ground as the canvas. */
  backgroundColor?: string;
}

/** Builds the standalone SVG document: one closed <path> per visible path,
 * with the draft hairline and reference bubble construction layer when
 * enabled, cropped to the grid plus padding. The guides grid stays on the
 * canvas and never ships in the export. */
export function buildExportSvg(
  paths: StyledPath[],
  circles: GridCircle[],
  reference?: ReferenceExportOptions,
): string {
  if (circles.length === 0 || paths.length === 0) {
    throw new Error("nothing to export: no paths or no grid");
  }

  // The citation bubbles reach circle radius + leader + bubble radius from a
  // grid-edge circle's center; widen the crop so they survive.
  const pad =
    circles[0].r + 24 + (reference?.referenceBubbles ? BUBBLE_LEADER + BUBBLE_R + 2 : 0);
  const minX = circles[0].x - pad;
  const minY = circles[0].y - pad;
  const maxX = circles[circles.length - 1].x + pad;
  const maxY = circles[circles.length - 1].y + pad;
  const vbW = (maxX - minX).toFixed(2);
  const vbH = (maxY - minY).toFixed(2);

  const pathElements = paths
    .filter((p) => p.visible && p.nodes.length >= 2)
    .map((p) => {
      const compiled = compileClosedLoop(p.nodes, circles);
      if (!compiled.valid) return "";
      const fill = p.fillEnabled ? resolveInk(p.fill) : "none";
      const stroke = hasStroke(p) ? resolveInk(p.stroke) : "none";
      const sw = hasStroke(p) ? p.strokeWidth : 0;
      return `  <path id="${p.id}" d="${compiled.d}" fill="${fill}" fill-rule="nonzero" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`;
    })
    .filter(Boolean)
    .join("\n");

  const referenceElements = reference
    ? paths
        .filter((p) => p.visible && p.nodes.length >= 2)
        .map((p) => {
          const marks = computePathReference(p.nodes, circles);
          if (!marks) return "";
          const f = (v: number) => v.toFixed(2);
          const hairlines = reference.draftHairline
            ? marks.cycles
                .map(
                  (c) => `  <g id="hairline-${p.id}-${c.index}">
    <circle cx="${f(c.circle.x)}" cy="${f(c.circle.y)}" r="${f(c.circle.r)}" />
    <line x1="${f(c.circle.x - 3)}" y1="${f(c.circle.y)}" x2="${f(c.circle.x + 3)}" y2="${f(c.circle.y)}" />
    <line x1="${f(c.circle.x)}" y1="${f(c.circle.y - 3)}" x2="${f(c.circle.x)}" y2="${f(c.circle.y + 3)}" />
  </g>`,
                )
                .join("\n") +
              marks.links
                .map(
                  (l, i) =>
                    `  <line id="hairline-${p.id}-link-${i}" x1="${f(l.x1)}" y1="${f(l.y1)}" x2="${f(l.x2)}" y2="${f(l.y2)}" />`,
                )
                .join("\n")
            : "";
          const bubbles = reference.referenceBubbles
            ? marks.bubbles
                .map((b) => {
                  const dx = b.center.x - b.from.x;
                  const dy = b.center.y - b.from.y;
                  const len = Math.hypot(dx, dy);
                  const stop = len - BUBBLE_R;
                  return `  <g id="bubble-${p.id}-${b.index}">
    <line x1="${f(b.from.x)}" y1="${f(b.from.y)}" x2="${f(b.from.x + (dx / len) * stop)}" y2="${f(b.from.y + (dy / len) * stop)}" />
    <circle cx="${f(b.center.x)}" cy="${f(b.center.y)}" r="${BUBBLE_R}" />
    <text x="${f(b.center.x)}" y="${f(b.center.y)}" font-size="4.5" text-anchor="middle" dominant-baseline="central" fill="${reference.hairlineColor}" stroke="none">${b.index}</text>
  </g>`;
                })
                .join("\n")
            : "";
          return [hairlines, bubbles].filter(Boolean).join("\n");
        })
        .filter(Boolean)
        .join("\n")
    : "";

  const referenceBlock = referenceElements
    ? `\n  <g id="layer-reference" stroke="${reference!.hairlineColor}" stroke-opacity="0.55" stroke-width="0.75" fill="none">\n${referenceElements}\n  </g>`
    : "";

  const backgroundRect = reference?.backgroundColor
    ? `\n  <rect id="background" x="${minX.toFixed(2)}" y="${minY.toFixed(2)}" width="${vbW}" height="${vbH}" fill="${reference.backgroundColor}" />`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${vbW} ${vbH}" width="${vbW}" height="${vbH}">
${backgroundRect}${pathElements}${referenceBlock}
</svg>`;
}
