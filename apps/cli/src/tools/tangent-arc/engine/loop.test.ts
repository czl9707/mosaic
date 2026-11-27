import { describe, expect, it } from "vitest";
import { compileClosedLoop, type GridCircle, type LoopNode } from "./loop";

const node = (col: number, row: number, dir: LoopNode["dir"]): LoopNode => ({ col, row, dir });

function grid(cols: number, rows: number, dx = 100, dy = 100, r = 20): GridCircle[] {
  const circles: GridCircle[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      circles.push({ col, row, key: `${col},${row}`, x: col * dx, y: row * dy, r });
    }
  }
  return circles;
}

describe("compileClosedLoop — single-circle loop [N0, N0]", () => {
  it("renders a full circle as two 180° arcs and one ring edge", () => {
    const compiled = compileClosedLoop([node(1, 1, "CW"), node(1, 1, "CW")], grid(3, 3));
    expect(compiled.valid).toBe(true);
    if (!compiled.valid) return;
    expect(compiled.isSingleCircle).toBe(true);
    expect(compiled.edges).toHaveLength(1);
    expect(compiled.edges[0].isCircleRing).toBe(true);
    expect(compiled.arcs).toHaveLength(1);
    // CW wrap: arc midpoint at the bottom of the circle (y-down screen space).
    expect(compiled.arcs[0].midPoint.x).toBeCloseTo(100, 6);
    expect(compiled.arcs[0].midPoint.y).toBeCloseTo(120, 6);
    expect(compiled.d).toContain("A 20.000 20.000 0 1 1");
    expect(compiled.d.trim().endsWith("Z")).toBe(true);
  });

  it("flips the arc midpoint above center for CCW", () => {
    const compiled = compileClosedLoop([node(1, 1, "CCW"), node(1, 1, "CCW")], grid(3, 3));
    if (!compiled.valid) throw new Error("expected a valid loop");
    expect(compiled.arcs[0].midPoint.y).toBeCloseTo(80, 6);
  });
});

describe("compileClosedLoop — two-circle capsule, both CW", () => {
  // Belt over the top: (0,−20) → (100,−20), wrap the right side of circle
  // (1,0), back along (100,20) → (0,20), wrap the left side of circle (0,0).
  const nodes = [node(0, 0, "CW"), node(1, 0, "CW"), node(0, 0, "CW")];

  it("emits the top tangent, the bottom return tangent, and side arcs", () => {
    const compiled = compileClosedLoop(nodes, grid(2, 1));
    expect(compiled.valid).toBe(true);
    if (!compiled.valid) return;
    expect(compiled.isSingleCircle).toBe(false);
    expect(compiled.edges).toHaveLength(2);
    expect(compiled.arcs).toHaveLength(2);

    expect(compiled.d.startsWith("M 0.000 -20.000")).toBe(true);
    expect(compiled.d).toContain("L 100.000 -20.000");
    expect(compiled.d).toContain("L 0.000 20.000");
    expect(compiled.d.trim().endsWith("Z")).toBe(true);

    const rightArc = compiled.arcs.find((a) => a.nodeIndex === 1);
    const leftArc = compiled.arcs.find((a) => a.nodeIndex === 0);
    expect(rightArc?.midPoint.x).toBeCloseTo(120, 6);
    expect(rightArc?.midPoint.y).toBeCloseTo(0, 6);
    expect(leftArc?.midPoint.x).toBeCloseTo(-20, 6);
    expect(leftArc?.midPoint.y).toBeCloseTo(0, 6);
  });
});

describe("compileClosedLoop — two-circle figure-eight, CW→CCW", () => {
  // Crossing tangents: depart circle (0,0) at (8, −18.3303), arrive circle
  // (1,0) at (92, 18.3303); the CCW wrap rounds the far (right) side of
  // (1,0) with midpoint (120, 0), recrosses to (8, 18.3303), and the CW
  // wrap rounds the far (left) side of (0,0) with midpoint (−20, 0).
  const nodes = [node(0, 0, "CW"), node(1, 0, "CCW"), node(0, 0, "CW")];
  const cosPhi = Math.sqrt(0.84);
  const r = 20;

  it("emits both crossing tangents and wraps the far sides", () => {
    const compiled = compileClosedLoop(nodes, grid(2, 1));
    expect(compiled.valid).toBe(true);
    if (!compiled.valid) return;
    expect(compiled.edges).toHaveLength(2);
    expect(compiled.arcs).toHaveLength(2);

    expect(compiled.d.startsWith(`M ${(r * 0.4).toFixed(3)} ${(-r * cosPhi).toFixed(3)}`)).toBe(true);
    expect(compiled.d).toContain(`L ${(100 - r * 0.4).toFixed(3)} ${(r * cosPhi).toFixed(3)}`);
    expect(compiled.d).toContain(`L ${(r * 0.4).toFixed(3)} ${(r * cosPhi).toFixed(3)}`);

    const farArc = compiled.arcs.find((a) => a.nodeIndex === 1);
    const leftArc = compiled.arcs.find((a) => a.nodeIndex === 0);
    expect(farArc?.midPoint.x).toBeCloseTo(120, 6);
    expect(farArc?.midPoint.y).toBeCloseTo(0, 6);
    expect(leftArc?.midPoint.x).toBeCloseTo(-20, 6);
    expect(leftArc?.midPoint.y).toBeCloseTo(0, 6);
  });
});

describe("compileClosedLoop — revisited circles", () => {
  it("compiles a loop that visits each of two circles twice", () => {
    const nodes = [
      node(0, 0, "CW"),
      node(1, 0, "CW"),
      node(0, 0, "CW"),
      node(1, 0, "CW"),
      node(0, 0, "CW"),
    ];
    const compiled = compileClosedLoop(nodes, grid(2, 1));
    expect(compiled.valid).toBe(true);
    if (!compiled.valid) return;
    expect(compiled.edges).toHaveLength(4);
    expect(compiled.arcs).toHaveLength(4);
    for (const arc of compiled.arcs) {
      const center = arc.circle;
      const dist = Math.hypot(arc.midPoint.x - center.x, arc.midPoint.y - center.y);
      expect(dist).toBeCloseTo(center.r, 6);
    }
  });

  it("handles the transcript bug recipe — grazes the revisited circle, never cuts inside", () => {
    const nodes = [
      node(0, 0, "CW"),
      node(1, 1, "CW"),
      node(1, 2, "CW"),
      node(0, 2, "CCW"),
      node(1, 3, "CW"),
      node(0, 3, "CW"),
      node(0, 2, "CW"),
      node(0, 0, "CW"),
    ];
    const compiled = compileClosedLoop(nodes, grid(2, 4, 76, 76));
    expect(compiled.valid).toBe(true);
    if (!compiled.valid) return;
    expect(compiled.edges).toHaveLength(7);
    expect(compiled.arcs).toHaveLength(7);
    for (const arc of compiled.arcs) {
      const center = arc.circle;
      const dist = Math.hypot(arc.midPoint.x - center.x, arc.midPoint.y - center.y);
      expect(dist).toBeCloseTo(center.r, 6);
      expect(arc.delta).toBeLessThan(Math.PI * 2 - 1e-4);
    }
    expect(compiled.d.trim().endsWith("Z")).toBe(true);

    // The second (0,2) visit sits between two collinear vertical tangents:
    // the belt grazes its left edge with a zero-sweep arc (suppressed from
    // the path data) instead of cutting through the circle.
    const secondVisit = compiled.arcs.find((a) => a.nodeIndex === 6);
    expect(secondVisit?.delta).toBeCloseTo(0, 6);
    expect(secondVisit?.midPoint.x).toBeCloseTo(-20, 6);
    expect(secondVisit?.midPoint.y).toBeCloseTo(152, 6);
    expect(compiled.d).not.toMatch(/A [^ ]+ [^ ]+ 0 [01] [01] -20\.000 152\.000/);
  });
});

describe("compileClosedLoop — degenerate inputs", () => {
  it("rejects fewer than two nodes", () => {
    expect(compileClosedLoop([], grid(2, 1)).valid).toBe(false);
    expect(compileClosedLoop([node(0, 0, "CW")], grid(2, 1)).valid).toBe(false);
  });

  it("rejects nodes referencing circles outside the grid", () => {
    expect(compileClosedLoop([node(9, 9, "CW"), node(9, 9, "CW")], grid(2, 1)).valid).toBe(false);
  });

  it("rejects a multi-circle loop whose bitangent does not exist", () => {
    // Two circles 40px apart with r = 20 each and CCW→CW crossing: H = 40 = d
    // ⇒ no tangent. Closed loop over them must report invalid, not throw.
    const circles = grid(2, 1, 40, 100, 20);
    const nodes = [node(0, 0, "CCW"), node(1, 0, "CW"), node(0, 0, "CCW")];
    expect(compileClosedLoop(nodes, circles).valid).toBe(false);
  });
});
