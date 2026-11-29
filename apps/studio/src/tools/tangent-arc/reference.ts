import {
  compileClosedLoop,
  getCircleAt,
  type CompiledLoop,
  type GridCircle,
  type LoopNode,
} from "./engine/loop.ts";
import { computeBitangent, type Dir } from "./engine/bitangent.ts";

export interface ReferenceCycle {
  index: number;
  /** Position of the circle's first wrap in the node sequence. */
  nodeIndex: number;
  circle: GridCircle;
}

/** A tangent segment between two connected circles. */
export interface ReferenceLink {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ReferenceBubble {
  index: number;
  /** The used circle's center, where the leader line starts. */
  from: { x: number; y: number };
  /** Bubble center. */
  center: { x: number; y: number };
}

export interface PathReference {
  cycles: ReferenceCycle[];
  links: ReferenceLink[];
  bubbles: ReferenceBubble[];
}

/** Distance from the circle rim to the bubble center. */
export const BUBBLE_LEADER = 14;
/** Citation bubble radius. */
export const BUBBLE_R = 4.5;

/** Construction marks for one closed path: each wrapped circle as a hairline
 * cycle (numbered in construction order), all four common tangents between
 * every pair of connected circles, and a citation bubble per cycle along the
 * outward-pointing bisector of its two edges. Returns null for an invalid
 * loop. */
export function computePathReference(
  nodes: LoopNode[],
  circles: GridCircle[],
): PathReference | null {
  const compiled = compileClosedLoop(nodes, circles);
  if (!compiled.valid) return null;

  const k = nodes.length - 1;
  const seen = new Set<string>();
  const cycles: ReferenceCycle[] = [];
  for (let i = 0; i < k; i++) {
    const key = `${nodes[i].col},${nodes[i].row}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const circle = getCircleAt(circles, nodes[i].col, nodes[i].row);
    if (circle) cycles.push({ index: cycles.length + 1, nodeIndex: i, circle });
  }

  // All four common tangents (two external, two crossed internal) between
  // each unique connected pair of circles; a pair joined by two loop edges
  // still gets one set.
  const links: ReferenceLink[] = [];
  const paired = new Set<string>();
  const DIRS: Dir[] = ["CW", "CCW"];
  for (const edge of compiled.edges) {
    if (edge.isCircleRing || !edge.from || !edge.to) continue;
    const a = edge.from.circle;
    const b = edge.to.circle;
    const pairKey = [`${a.col},${a.row}`, `${b.col},${b.row}`].sort().join("|");
    if (paired.has(pairKey)) continue;
    paired.add(pairKey);
    for (const d1 of DIRS) {
      for (const d2 of DIRS) {
        const bt = computeBitangent(a, d1, b, d2);
        if (bt.valid) links.push({ x1: bt.p1.x, y1: bt.p1.y, x2: bt.p2.x, y2: bt.p2.y });
      }
    }
  }

  const polygon = ropePolygon(compiled);
  const bubbles = cycles
    .map((c): ReferenceBubble | null => {
      const arc = compiled.arcs.find((a) => a.nodeIndex === c.nodeIndex);
      if (!arc) return null;
      // Rays along the two edges leaving this circle.
      const rays: { x: number; y: number }[] = [];
      for (const edge of compiled.edges) {
        if (edge.isCircleRing || !edge.from || !edge.to) continue;
        if (edge.from.col === c.circle.col && edge.from.row === c.circle.row) {
          rays.push(unit(edge.p2.x - edge.p1.x, edge.p2.y - edge.p1.y));
        } else if (edge.to.col === c.circle.col && edge.to.row === c.circle.row) {
          rays.push(unit(edge.p1.x - edge.p2.x, edge.p1.y - edge.p2.y));
        }
      }
      let bisector: { x: number; y: number };
      if (rays.length < 2) {
        // No edge pair to bisect (single-circle loop): any radial is
        // outward; the wrap-arc radial keeps the capsule test honest.
        bisector = unit(arc.midPoint.x - c.circle.x, arc.midPoint.y - c.circle.y);
      } else {
        const sum = { x: rays[0].x + rays[1].x, y: rays[0].y + rays[1].y };
        bisector =
          Math.hypot(sum.x, sum.y) < 1e-6
            ? { x: -rays[0].y, y: rays[0].x }
            : unit(sum.x, sum.y);
        // Two bisectors exist, and neither the bigger nor the smaller angle
        // is always the external-facing one. Test where each lands relative
        // to the whole rope polygon and keep the one outside.
        const probe = {
          x: c.circle.x + bisector.x * (c.circle.r + BUBBLE_LEADER),
          y: c.circle.y + bisector.y * (c.circle.r + BUBBLE_LEADER),
        };
        if (pointInPolygon(polygon, probe)) {
          bisector = { x: -bisector.x, y: -bisector.y };
        }
      }
      return {
        index: c.index,
        from: { x: c.circle.x, y: c.circle.y },
        center: {
          x: c.circle.x + bisector.x * (c.circle.r + BUBBLE_LEADER),
          y: c.circle.y + bisector.y * (c.circle.r + BUBBLE_LEADER),
        },
      };
    })
    .filter((b): b is ReferenceBubble => b !== null);
  if (bubbles.length !== cycles.length) return null;

  return { cycles, links, bubbles };
}

/** The rope outline as a closed polygon: each straight edge followed by its
 * wrap arc, sampled at 10° steps. */
export function ropePolygon(compiled: CompiledLoop): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  if (compiled.isSingleCircle && compiled.arcs.length > 0) {
    const c = compiled.arcs[0].circle;
    for (let s = 0; s < 36; s++) {
      const ang = (s / 36) * Math.PI * 2;
      pts.push({ x: c.x + c.r * Math.cos(ang), y: c.y + c.r * Math.sin(ang) });
    }
    return pts;
  }
  const edgeCount = compiled.edges.length;
  for (let i = 0; i < edgeCount; i++) {
    const edge = compiled.edges[i];
    pts.push(edge.p1, edge.p2);
    const arc = compiled.arcs.find((a) => a.nodeIndex === (i + 1) % edgeCount);
    if (!arc) continue;
    let delta = arc.delta;
    if (delta < 1e-4) continue;
    const TWO_PI = Math.PI * 2;
    if (Math.abs(delta - TWO_PI) < 1e-4) delta = TWO_PI;
    const steps = Math.max(2, Math.ceil(delta / (Math.PI / 18)));
    for (let s = 0; s <= steps; s++) {
      const ang = arc.dir === "CW" ? arc.aIn + (delta * s) / steps : arc.aIn - (delta * s) / steps;
      pts.push({
        x: arc.circle.x + arc.circle.r * Math.cos(ang),
        y: arc.circle.y + arc.circle.r * Math.sin(ang),
      });
    }
  }
  return pts;
}

export function pointInPolygon(
  pts: { x: number; y: number }[],
  p: { x: number; y: number },
): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function unit(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  return len < 1e-9 ? { x: 0, y: -1 } : { x: x / len, y: y / len };
}
