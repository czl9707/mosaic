import { describe, expect, it } from "vitest";
import {
  buildInsertedLoop,
  evaluateElasticSnap,
  removeNodeFromLoop,
} from "./recipe";
import type { LoopNode } from "./loop";
import type { GridCircle } from "./loop";

const node = (col: number, row: number, dir: LoopNode["dir"]): LoopNode => ({ col, row, dir });

const circle = (col: number, row: number, x: number, y: number, r: number): GridCircle => ({
  col,
  row,
  key: `${col},${row}`,
  x,
  y,
  r,
});

describe("buildInsertedLoop", () => {
  it("expands a single-circle loop [N0, N0] to [N0, N1, N0]", () => {
    const nodes = [node(0, 0, "CW"), node(0, 0, "CW")];
    const inserted = buildInsertedLoop(nodes, 0, 2, 0, "CCW");
    expect(inserted).toEqual([node(0, 0, "CW"), node(2, 0, "CCW"), node(0, 0, "CW")]);
  });

  it("splices the new node after the dragged edge's start node", () => {
    const nodes = [node(0, 0, "CW"), node(1, 0, "CW"), node(0, 0, "CW")];
    const inserted = buildInsertedLoop(nodes, 1, 2, 1, "CW");
    expect(inserted).toEqual([
      node(0, 0, "CW"),
      node(1, 0, "CW"),
      node(2, 1, "CW"),
      node(0, 0, "CW"),
    ]);
  });
});

describe("removeNodeFromLoop", () => {
  it("collapses a capsule to a single-circle loop", () => {
    const nodes = [node(0, 0, "CW"), node(1, 0, "CCW"), node(0, 0, "CW")];
    expect(removeNodeFromLoop(nodes, 0)).toEqual([node(1, 0, "CCW"), node(1, 0, "CCW")]);
    expect(removeNodeFromLoop(nodes, 1)).toEqual([node(0, 0, "CW"), node(0, 0, "CW")]);
  });

  it("keeps the loop closed when removing a middle node", () => {
    const nodes = [
      node(0, 0, "CW"),
      node(1, 0, "CW"),
      node(2, 1, "CCW"),
      node(0, 0, "CW"),
    ];
    expect(removeNodeFromLoop(nodes, 1)).toEqual([
      node(0, 0, "CW"),
      node(2, 1, "CCW"),
      node(0, 0, "CW"),
    ]);
  });

  it("returns empty when removing the last remaining circle", () => {
    expect(removeNodeFromLoop([node(0, 0, "CW"), node(0, 0, "CW")], 0)).toEqual([]);
  });
});

describe("evaluateElasticSnap — endpoint guard", () => {
  it("refuses the target when it is an endpoint of the dragged edge", () => {
    const nodes = [node(0, 0, "CW"), node(1, 0, "CW"), node(0, 0, "CW")];
    const circles = [
      circle(0, 0, 0, 0, 20),
      circle(1, 0, 100, 0, 20),
    ];
    expect(evaluateElasticSnap(nodes, 0, circles[1], 150, 0, circles)).toBeNull();
    expect(evaluateElasticSnap(nodes, 0, circles[0], 50, 0, circles)).toBeNull();
  });
});

describe("evaluateElasticSnap — wrap-side inference", () => {
  // Capsule (0,0)CW → (1,0)CW, edge 0 = the top tangent. Target: circle
  // (1,1) at (100,100) with r = 50. Both candidate wraps round the underside
  // of the target; their arc midpoints sit 8.7px apart:
  //   CW  midpoint (117.015, 147.016) — arrival on the upper-right (outer
  //                                    tangent), 254° wrap to the left edge
  //   CCW midpoint (124.909, 143.354) — arrival lower-left (crossing
  //                                    tangent), 209° wrap under the bottom
  const nodes = [node(0, 0, "CW"), node(1, 0, "CW"), node(0, 0, "CW")];
  const circles = [
    circle(0, 0, 0, 0, 20),
    circle(1, 0, 100, 0, 20),
    circle(1, 1, 100, 100, 50),
  ];
  const cwMid = { x: 117.015, y: 147.016 };
  const ccwMid = { x: 124.909, y: 143.354 };

  it("stages the sweeping wrap anywhere in the half facing the edge", () => {
    // Cursor between the edge line and the chord through the target's
    // center: that half always stages the farther wrap — CW here.
    for (const [px, py] of [[100, 40], [90, 60]] as const) {
      const snap = evaluateElasticSnap(nodes, 0, circles[2], px, py, circles);
      if (!snap) throw new Error("expected a snap candidate");
      expect(snap.dir).toBe("CW");
    }
  });

  it("stages the hugging wrap anywhere in the half facing away", () => {
    // Both candidate midpoints sit far below the top tangent (offsets
    // ≈163–167 vs the center's 120), so the whole outer half stages the
    // nearer wrap.
    for (const [px, py] of [[cwMid.x, cwMid.y], [ccwMid.x, ccwMid.y], [100, 150]] as const) {
      const snap = evaluateElasticSnap(nodes, 0, circles[2], px, py, circles);
      if (!snap) throw new Error("expected a snap candidate");
      expect(snap.dir).toBe("CCW");
    }
  });

  it("reports each candidate's distance to the cursor", () => {
    // Cursor in the far half stages CCW, whose midpoint is ccwMid.
    const snap = evaluateElasticSnap(nodes, 0, circles[2], ccwMid.x, ccwMid.y, circles);
    if (!snap) throw new Error("expected a snap candidate");
    expect(snap.dir).toBe("CCW");
    expect(snap.distToCursor).toBeLessThan(0.01);
  });
});

describe("evaluateElasticSnap — edge-half staging", () => {
  // Capsule along the x-axis; edge 0 is the top tangent at y = −20. Target
  // circle at (200, 100), so its center sits 120px from the edge line: the
  // near half is y < 100, the far half y > 100. The two cursor probes are
  // equidistant from the center, one in each half.
  const nodes = [node(0, 0, "CW"), node(1, 0, "CW"), node(0, 0, "CW")];
  const circles = [
    circle(0, 0, 0, 0, 20),
    circle(1, 0, 100, 0, 20),
    circle(2, 1, 200, 100, 20),
  ];

  it("stages the wrap whose arc midpoint shares the cursor's half", () => {
    const near = evaluateElasticSnap(nodes, 0, circles[2], 200, 90, circles);
    const far = evaluateElasticSnap(nodes, 0, circles[2], 200, 110, circles);
    if (!near || !far) throw new Error("expected snap candidates");
    expect(near.dir).not.toBe(far.dir);
    // Inverted mapping: the near half stages the sweeping wrap, so its arc
    // midpoint ends up farther from the edge line than the far half's.
    expect(Math.abs(near.arcMidpoint.y + 20)).toBeGreaterThan(Math.abs(far.arcMidpoint.y + 20));
    expect(near.newNodes).toContainEqual(node(2, 1, near.dir));
    expect(far.newNodes).toContainEqual(node(2, 1, far.dir));
  });
});

describe("evaluateElasticSnap — single-circle ring edge", () => {
  it("expands [N0, N0] into a two-circle loop through the dragged ring", () => {
    const nodes = [node(0, 0, "CW"), node(0, 0, "CW")];
    const circles = [
      circle(0, 0, 0, 0, 20),
      circle(2, 0, 200, 0, 20),
    ];
    // CW candidate midpoint: the right side of circle (2,0).
    const snap = evaluateElasticSnap(nodes, 0, circles[1], 220, 0, circles);
    expect(snap).not.toBeNull();
    if (!snap) return;
    expect(snap.dir).toBe("CW");
    expect(snap.newNodes).toEqual([
      node(0, 0, "CW"),
      node(2, 0, "CW"),
      node(0, 0, "CW"),
    ]);
    expect(snap.arcMidpoint.x).toBeCloseTo(220, 6);
    expect(snap.arcMidpoint.y).toBeCloseTo(0, 6);
  });

  it("splits a collinear target along the edge axis", () => {
    // The ring edge's line runs through the target's center, so the
    // near/far halves collapse; the far side stages the wrap bulging that
    // way and the near side the opposite one.
    const nodes = [node(0, 0, "CW"), node(0, 0, "CW")];
    const circles = [
      circle(0, 0, 0, 0, 20),
      circle(2, 0, 200, 0, 20),
    ];
    const far = evaluateElasticSnap(nodes, 0, circles[1], 220, 0, circles);
    const near = evaluateElasticSnap(nodes, 0, circles[1], 180, 0, circles);
    if (!far || !near) throw new Error("expected snap candidates");
    expect(far.dir).toBe("CW");
    expect(near.dir).toBe("CCW");
  });
});
