import { getCircleAt, type GridCircle, type LoopNode } from "./engine/loop.ts";

/** Radius of the circled index badge terminating each leader line. */
export const HAIRLINE_KNOB_R = 7.5;

/** Length of the leader line measured from the circle rim to the badge rim. */
export const HAIRLINE_LEADER_LENGTH = 22;

export interface HairlineMark {
  /** 1-based construction order across all sequences (deduped per circle). */
  index: number;
  circle: GridCircle;
  /** Direction pointing away from the centroid of the annotated circles. */
  angle: number;
  knobCenter: { x: number; y: number };
  /** Leader end just short of the badge rim. */
  lineEnd: { x: number; y: number };
}

/** Draft hairline annotations for the circles wrapped by the given node
 * sequences: one mark per distinct circle, numbered in construction order,
 * each with a leader line radiating away from the shape. */
export function computeHairlineMarks(
  sequences: LoopNode[][],
  circles: GridCircle[],
): HairlineMark[] {
  const used: GridCircle[] = [];
  const seen = new Set<string>();
  for (const nodes of sequences) {
    for (const n of nodes) {
      const key = `${n.col},${n.row}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const circle = getCircleAt(circles, n.col, n.row);
      if (!circle) continue;
      used.push(circle);
    }
  }
  if (used.length === 0) return [];

  const cx = used.reduce((s, c) => s + c.x, 0) / used.length;
  const cy = used.reduce((s, c) => s + c.y, 0) / used.length;

  return used.map((circle, i) => {
    const angle = Math.atan2(circle.y - cy, circle.x - cx);
    const knobDist = circle.r + HAIRLINE_LEADER_LENGTH + HAIRLINE_KNOB_R;
    const lineDist = circle.r + HAIRLINE_LEADER_LENGTH - 1.5;
    return {
      index: i + 1,
      circle,
      angle,
      knobCenter: {
        x: circle.x + Math.cos(angle) * knobDist,
        y: circle.y + Math.sin(angle) * knobDist,
      },
      lineEnd: {
        x: circle.x + Math.cos(angle) * lineDist,
        y: circle.y + Math.sin(angle) * lineDist,
      },
    };
  });
}
