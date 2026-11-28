import { compileClosedLoop, type CompiledLoop, type GridCircle, type LoopNode } from "./loop.ts";

/** Inserts `{ col, row, dir }` along edge `edgeIndex` of a closed loop,
 * handling both the single-circle `[N0, N0]` and multi-circle `[N0, …, N0]`
 * shapes. Returns the new closed node sequence. */
export function buildInsertedLoop(
  nodes: LoopNode[],
  edgeIndex: number,
  col: number,
  row: number,
  dir: LoopNode["dir"],
): LoopNode[] {
  if (nodes.length === 2 && nodes[0].col === nodes[1].col && nodes[0].row === nodes[1].row) {
    return [{ ...nodes[0] }, { col, row, dir }, { ...nodes[0] }];
  }
  const copy = nodes.map((n) => ({ ...n }));
  copy.splice(edgeIndex + 1, 0, { col, row, dir });
  return copy;
}

/** Removes the wrapped node at `nodeIndex` (0 .. k−1) from a closed loop,
 * re-closing on the new first node. Removing the last remaining circle
 * returns an empty sequence — the path dies. */
export function removeNodeFromLoop(nodes: LoopNode[], nodeIndex: number): LoopNode[] {
  const k = nodes.length - 1;
  if (k <= 1) return [];
  const openNodes = nodes.slice(0, k).map((n) => ({ ...n }));
  openNodes.splice(nodeIndex, 1);
  openNodes.push({ ...openNodes[0] });
  return openNodes;
}

export interface SnapCandidate {
  circle: GridCircle;
  dir: LoopNode["dir"];
  newNodes: LoopNode[];
  compiled: CompiledLoop;
  arcMidpoint: { x: number; y: number };
  distToCursor: number;
}

/** Evaluates both CW and CCW wraps of a dragged edge onto `targetCircle` and
 * stages the direction matching the cursor's half of the target: the circle
 * is split by the chord parallel to the dragged edge's line, and the cursor's
 * half (closer to / farther from the edge) stages the candidate whose
 * inserted arc midpoint lands in that same half. When both midpoints fall in
 * one half the nearest-to-cursor candidate wins. Returns null when the target
 * is one of the dragged edge's endpoints or neither candidate compiles. */
export function evaluateElasticSnap(
  nodes: LoopNode[],
  edgeIndex: number,
  targetCircle: GridCircle,
  mx: number,
  my: number,
  circles: GridCircle[],
): SnapCandidate | null {
  const nStart = nodes[edgeIndex];
  const nEnd = nodes[edgeIndex + 1];
  if (
    (nStart.col === targetCircle.col && nStart.row === targetCircle.row) ||
    (nEnd.col === targetCircle.col && nEnd.row === targetCircle.row)
  ) {
    return null;
  }

  const candidates = (["CW", "CCW"] as const)
    .map((dir): SnapCandidate | null => {
      const candidateNodes = buildInsertedLoop(nodes, edgeIndex, targetCircle.col, targetCircle.row, dir);
      const compiled = compileClosedLoop(candidateNodes, circles);
      if (!compiled.valid) return null;
      const insertedArc = compiled.arcs.find((a) => a.nodeIndex === edgeIndex + 1);
      if (!insertedArc) return null;
      return {
        circle: targetCircle,
        dir,
        newNodes: candidateNodes,
        compiled,
        arcMidpoint: insertedArc.midPoint,
        distToCursor: Math.hypot(insertedArc.midPoint.x - mx, insertedArc.midPoint.y - my),
      };
    })
    .filter((c): c is SnapCandidate => c !== null);

  if (candidates.length === 0) return null;

  const base = compileClosedLoop(nodes, circles);
  const baseEdge = base.valid ? base.edges[edgeIndex] : undefined;
  const staged =
    baseEdge &&
    candidates.length === 2 &&
    pickByEdgeHalf(candidates[0], candidates[1], baseEdge.p1, baseEdge.p2, targetCircle, mx, my);
  if (staged) return staged;

  candidates.sort((a, b) => a.distToCursor - b.distToCursor);
  return candidates[0];
}

/** Returns the candidate whose arc midpoint shares the cursor's half of the
 * target relative to the dragged edge's line, or null when both midpoints
 * sit in the same half. */
function pickByEdgeHalf(
  a: SnapCandidate,
  b: SnapCandidate,
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  target: GridCircle,
  mx: number,
  my: number,
): SnapCandidate | null {
  const ex = p2.x - p1.x;
  const ey = p2.y - p1.y;
  const len = Math.hypot(ex, ey);
  if (len < 1e-9) return null;
  const nx = -ey / len;
  const ny = ex / len;
  const offset = (x: number, y: number) => Math.abs((x - p1.x) * nx + (y - p1.y) * ny);
  const centerOffset = offset(target.x, target.y);
  const cursorNear = offset(mx, my) < centerOffset;
  const aNear = offset(a.arcMidpoint.x, a.arcMidpoint.y) < centerOffset;
  const bNear = offset(b.arcMidpoint.x, b.arcMidpoint.y) < centerOffset;
  if (aNear === bNear) return null;
  return (aNear === cursorNear) ? a : b;
}
