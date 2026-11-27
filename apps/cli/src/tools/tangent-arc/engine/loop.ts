import { computeBitangent, type Circle, type Dir } from "./bitangent.ts";

/** A LoopNode's circle on the grid: placement plus wrap direction. */
export interface LoopNode {
  col: number;
  row: number;
  dir: Dir;
}

/** A grid circle: its grid coordinates and pixel placement. */
export interface GridCircle extends Circle {
  col: number;
  row:  number;
  key: string;
}

export function getCircleAt(circles: GridCircle[], col: number, row: number): GridCircle | null {
  return circles.find((c) => c.col === col && c.row === row) ?? null;
}

export interface LoopEdge {
  edgeIndex: number;
  isCircleRing: boolean;
  circle?: Circle;
  from?: LoopNode & { circle: GridCircle };
  to?: LoopNode & { circle: GridCircle };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
}

export interface LoopArc {
  nodeIndex: number;
  circle: GridCircle;
  dir: Dir;
  aIn: number;
  aOut: number;
  delta: number;
  midPoint: { x: number; y: number };
}

export interface CompiledLoop {
  valid: boolean;
  isSingleCircle: boolean;
  d: string;
  edges: LoopEdge[];
  arcs: LoopArc[];
}

const invalidLoop: CompiledLoop = { valid: false, isSingleCircle: false, d: "", edges: [], arcs: [] };

/** Compiles a closed node sequence [N0, N1, …, Nk−1, N0] into SVG path data
 * plus its straight bitangent edges and wrapped circular arcs. A single-
 * circle loop renders as two 180° arcs forming the full circle. */
export function compileClosedLoop(nodes: LoopNode[], circles: GridCircle[]): CompiledLoop {
  if (!nodes || nodes.length < 2) return invalidLoop;

  if (nodes.length === 2 && nodes[0].col === nodes[1].col && nodes[0].row === nodes[1].row) {
    const c = getCircleAt(circles, nodes[0].col, nodes[0].row);
    if (!c) return invalidLoop;

    const sweepFlag = nodes[0].dir === "CW" ? 1 : 0;
    const xLeft = (c.x - c.r).toFixed(3);
    const xRight = (c.x + c.r).toFixed(3);
    const yMid = c.y.toFixed(3);
    const rStr = c.r.toFixed(3);

    const d = `M ${xRight} ${yMid} A ${rStr} ${rStr} 0 1 ${sweepFlag} ${xLeft} ${yMid} A ${rStr} ${rStr} 0 1 ${sweepFlag} ${xRight} ${yMid} Z`;

    return {
      valid: true,
      isSingleCircle: true,
      d,
      edges: [
        {
          edgeIndex: 0,
          isCircleRing: true,
          circle: c,
          p1: { x: c.x + c.r, y: c.y },
          p2: { x: c.x - c.r, y: c.y },
        },
      ],
      arcs: [
        {
          nodeIndex: 0,
          circle: c,
          dir: nodes[0].dir,
          aIn: 0,
          aOut: 0,
          delta: 0,
          midPoint: { x: c.x, y: c.y + (nodes[0].dir === "CW" ? c.r : -c.r) },
        },
      ],
    };
  }

  const resolved = nodes.map((n) => {
    const circle = getCircleAt(circles, n.col, n.row);
    return circle ? { ...n, circle } : null;
  });
  if (resolved.some((r) => r === null)) return invalidLoop;
  const typed = resolved as (LoopNode & { circle: GridCircle })[];

  const edgeCount = typed.length - 1;
  const segments: { edgeIndex: number; from: (typeof typed)[number]; to: (typeof typed)[number]; bt: Extract<ReturnType<typeof computeBitangent>, { valid: true }> }[] = [];

  for (let i = 0; i < edgeCount; i++) {
    const from = typed[i];
    const to = typed[i + 1];
    const bt = computeBitangent(from.circle, from.dir, to.circle, to.dir);
    if (!bt.valid) return invalidLoop;
    segments.push({ edgeIndex: i, from, to, bt });
  }

  const TWO_PI = Math.PI * 2;
  const fmt = (v: number) => v.toFixed(3);
  const cmds: string[] = [];
  const arcs: LoopArc[] = [];

  cmds.push(`M ${fmt(segments[0].bt.p1.x)} ${fmt(segments[0].bt.p1.y)}`);

  for (let i = 0; i < edgeCount; i++) {
    const seg = segments[i];
    const nextSeg = segments[(i + 1) % edgeCount];
    const node = seg.to;
    const c = node.circle;

    cmds.push(`L ${fmt(seg.bt.p2.x)} ${fmt(seg.bt.p2.y)}`);

    // Circular arc on this node's circle from the arrival normal angle to
    // the departure normal angle, in the node's wrap direction.
    const aIn = seg.bt.angle2;
    const aOut = nextSeg.bt.angle1;
    const delta =
      node.dir === "CW"
        ? ((aOut - aIn) % TWO_PI + TWO_PI) % TWO_PI
        : ((aIn - aOut) % TWO_PI + TWO_PI) % TWO_PI;

    const midAngle = node.dir === "CW" ? aIn + delta * 0.5 : aIn - delta * 0.5;

    arcs.push({
      nodeIndex: (i + 1) % edgeCount,
      circle: c,
      dir: node.dir,
      aIn,
      aOut,
      delta,
      midPoint: {
        x: c.x + c.r * Math.cos(midAngle),
        y: c.y + c.r * Math.sin(midAngle),
      },
    });

    if (delta > 1e-4 && Math.abs(delta - TWO_PI) > 1e-4) {
      const largeArcFlag = delta > Math.PI ? 1 : 0;
      const sweepFlag = node.dir === "CW" ? 1 : 0;
      cmds.push(`A ${fmt(c.r)} ${fmt(c.r)} 0 ${largeArcFlag} ${sweepFlag} ${fmt(nextSeg.bt.p1.x)} ${fmt(nextSeg.bt.p1.y)}`);
    }
  }

  cmds.push("Z");

  return {
    valid: true,
    isSingleCircle: false,
    d: cmds.join(" "),
    edges: segments.map((s) => ({
      edgeIndex: s.edgeIndex,
      isCircleRing: false,
      from: s.from,
      to: s.to,
      p1: s.bt.p1,
      p2: s.bt.p2,
    })),
    arcs,
  };
}
