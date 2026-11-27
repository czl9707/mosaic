import { describe, expect, it } from "vitest";
import { computeGridCircles } from "./grid";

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
});
