import { describe, expect, it } from "vitest";
import { computeGridCircles, computeGridRules } from "./grid";

describe("computeGridCircles", () => {
  it("centers the grid in the viewport", () => {
    // 3 × 2 grid, 100px cells, r = 20 in an 800 × 400 viewport:
    // total grid 200 × 100, origin (300, 150).
    const circles = computeGridCircles({
      cols: 3,
      rows: 2,
      dx: 100,
      dy: 100,
      radius: 20,
      width: 800,
      height: 400,
    });
    expect(circles).toHaveLength(6);
    const first = circles.find((c) => c.col === 0 && c.row === 0);
    const last = circles.find((c) => c.col === 2 && c.row === 1);
    expect(first?.x).toBeCloseTo(300, 9);
    expect(first?.y).toBeCloseTo(150, 9);
    expect(last?.x).toBeCloseTo(500, 9);
    expect(last?.y).toBeCloseTo(250, 9);
    for (const c of circles) {
      expect(c.r).toBe(20);
    }
  });

  it("keys circles as col,row", () => {
    const circles = computeGridCircles({
      cols: 2,
      rows: 2,
      dx: 50,
      dy: 50,
      radius: 10,
      width: 200,
      height: 200,
    });
    expect(circles.map((c) => c.key).sort()).toEqual(["0,0", "0,1", "1,0", "1,1"]);
  });

  it("makes one cell per circle and per gap, boundaries at circle tangent edges", () => {
    // 3 cols × 2 rows, 100px cells, r = 20 → 5 × 3 cells.
    // Circle centers at x = 300, 400, 500, y = 150, 250.
    const circles = computeGridCircles({
      cols: 3,
      rows: 2,
      dx: 100,
      dy: 100,
      radius: 20,
      width: 800,
      height: 400,
    });
    const { xs, ys } = computeGridRules(circles);
    expect(xs).toEqual([280, 320, 380, 420, 480, 520]);
    expect(ys).toEqual([130, 170, 230, 270]);
  });

  it("emits the shared boundary once when the gap cell collapses at r = cell/2", () => {
    const circles = computeGridCircles({
      cols: 3,
      rows: 2,
      dx: 100,
      dy: 100,
      radius: 50,
      width: 800,
      height: 400,
    });
    const { xs, ys } = computeGridRules(circles);
    expect(xs).toEqual([250, 350, 450, 550]);
    expect(ys).toEqual([100, 200, 300]);
  });
});
