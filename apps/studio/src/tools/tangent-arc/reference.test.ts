import { describe, expect, it } from "vitest";
import { computePathReference, BUBBLE_LEADER } from "./reference";
import type { GridCircle, LoopNode } from "./engine/loop";

const node = (col: number, row: number, dir: LoopNode["dir"]): LoopNode => ({ col, row, dir });

const circle = (col: number, row: number, x: number, y: number, r: number): GridCircle => ({
  col,
  row,
  key: `${col},${row}`,
  x,
  y,
  r,
});

describe("computePathReference", () => {
  const circles = [
    circle(0, 0, 0, 0, 20),
    circle(1, 0, 100, 0, 20),
  ];

  it("numbers each wrapped circle once, in construction order", () => {
    const marks = computePathReference(
      [node(0, 0, "CW"), node(1, 0, "CCW"), node(0, 0, "CW")],
      circles,
    );
    if (!marks) throw new Error("expected marks");
    expect(marks.cycles.map((c) => [c.index, c.circle.col, c.circle.row])).toEqual([
      [1, 0, 0],
      [2, 1, 0],
    ]);
  });

  it("draws all four common tangents once per connected circle pair", () => {
    const nodes = [node(0, 0, "CW"), node(1, 0, "CCW"), node(0, 0, "CW")];
    const marks = computePathReference(nodes, circles);
    if (!marks) throw new Error("expected marks");
    // The capsule joins (0,0) and (1,0) with two edges — one pair, four lines.
    expect(marks.links).toHaveLength(4);
    for (const link of marks.links) {
      for (const c of circles) {
        // Both endpoints sit on a rim…
        const d1 = Math.hypot(link.x1 - c.x, link.y1 - c.y);
        const d2 = Math.hypot(link.x2 - c.x, link.y2 - c.y);
        const touches = [d1, d2].filter((d) => Math.abs(d - c.r) < 1e-3).length;
        // …and the segment stays tangent to the circle it touches.
        if (touches > 0) {
          const len = Math.hypot(link.x2 - link.x1, link.y2 - link.y1);
          const dist =
            Math.abs(
              (link.x2 - link.x1) * (c.y - link.y1) - (link.y2 - link.y1) * (c.x - link.x1),
            ) / len;
          expect(dist).toBeCloseTo(c.r, 3);
        }
      }
    }
    // Externals span the centers horizontally at ±r.
    const flat = marks.links.filter(
      (l) => l.y1 === l.y2 || Math.abs(l.y1 - l.y2) < 1e-9,
    );
    expect(flat.map((l) => l.y1).sort((a, b) => a - b)).toEqual([-20, 20]);
  });

  it("pushes each bubble out along the radial through its wrap-arc midpoint", () => {
    // Capsule: the wrap arcs sit on the outer end caps, so both bubbles
    // point away from the shape.
    const marks = computePathReference(
      [node(0, 0, "CW"), node(1, 0, "CCW"), node(0, 0, "CW")],
      circles,
    );
    if (!marks) throw new Error("expected marks");
    const [left, right] = marks.bubbles;
    expect(left.from).toEqual({ x: 0, y: 0 });
    expect(left.center.x).toBeCloseTo(-20 - BUBBLE_LEADER, 3);
    expect(left.center.y).toBeCloseTo(0, 3);
    expect(right.from).toEqual({ x: 100, y: 0 });
    expect(right.center.x).toBeCloseTo(100 + 20 + BUBBLE_LEADER, 3);
    expect(right.center.y).toBeCloseTo(0, 3);
  });

  it("points concave cycles' bubbles along the outward edge bisector", () => {
    // Ten-circle loop with two CCW notches. For (3,1) and (2,1) the inward
    // bisector points up toward the shape's mass; the polygon test flips the
    // leader onto the outward bisector between the circle's two edges.
    // Grid spacing 100, r = 20.
    const seeds: [number, number, LoopNode["dir"]][] = [
      [0, 0, "CW"], [3, 0, "CW"], [4, 2, "CW"], [4, 4, "CW"], [3, 3, "CW"],
      [3, 1, "CCW"], [2, 4, "CW"], [1, 5, "CW"], [2, 1, "CCW"], [0, 1, "CW"],
    ];
    const loop = seeds.map(([col, row, dir]) => node(col, row, dir));
    const grid: GridCircle[] = [];
    for (let row = 0; row <= 5; row++) {
      for (let col = 0; col <= 4; col++) {
        grid.push(circle(col, row, col * 100, row * 100, 20));
      }
    }
    const marks = computePathReference([...loop, { ...loop[0] }], grid);
    if (!marks) throw new Error("expected marks");
    const bubble6 = marks.bubbles.find((b) => b.index === 6)!;
    const bubble9 = marks.bubbles.find((b) => b.index === 9)!;
    expect(bubble6.from).toEqual({ x: 300, y: 100 });
    expect(bubble6.center.x).toBeCloseTo(293.31, 1);
    expect(bubble6.center.y).toBeCloseTo(133.33, 1);
    expect(bubble9.from).toEqual({ x: 200, y: 100 });
    expect(bubble9.center.x).toBeCloseTo(174.33, 1);
    expect(bubble9.center.y).toBeCloseTo(122.29, 1);
  });

  it("gives a single-circle loop one cycle, no links, and a bubble on its wrap arc", () => {
    const marks = computePathReference([node(0, 0, "CW"), node(0, 0, "CW")], circles);
    if (!marks) throw new Error("expected marks");
    expect(marks.cycles).toHaveLength(1);
    expect(marks.links).toHaveLength(0);
    expect(marks.bubbles[0].from).toEqual({ x: 0, y: 0 });
    expect(marks.bubbles[0].center).toEqual({ x: 0, y: 20 + BUBBLE_LEADER });
  });

  it("returns null for a loop that does not compile", () => {
    expect(computePathReference([node(5, 5, "CW"), node(5, 5, "CW")], circles)).toBeNull();
  });
});
