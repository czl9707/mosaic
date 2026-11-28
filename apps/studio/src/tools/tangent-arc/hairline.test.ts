import { describe, expect, it } from "vitest";
import {
  computeHairlineMarks,
  HAIRLINE_KNOB_R,
  HAIRLINE_LEADER_LENGTH,
} from "./hairline";
import type { LoopNode, GridCircle } from "./engine/loop";

const node = (col: number, row: number): LoopNode => ({ col, row, dir: "CW" });

const circle = (col: number, row: number, x: number, y: number, r: number): GridCircle => ({
  col,
  row,
  key: `${col},${row}`,
  x,
  y,
  r,
});

describe("computeHairlineMarks", () => {
  const circles = [
    circle(0, 0, 0, 0, 20),
    circle(1, 0, 100, 0, 20),
    circle(2, 0, 200, 0, 20),
    circle(2, 1, 200, 100, 20),
  ];

  it("numbers distinct circles in sequence order, deduping repeats", () => {
    const sequences = [
      [node(0, 0), node(1, 0), node(0, 0)],
      [node(1, 0), node(2, 1), node(1, 0)],
    ];
    const marks = computeHairlineMarks(sequences, circles);
    expect(marks.map((m) => [m.index, m.circle.key])).toEqual([
      [1, "0,0"],
      [2, "1,0"],
      [3, "2,1"],
    ]);
  });

  it("skips nodes without a grid circle", () => {
    const marks = computeHairlineMarks([[node(9, 9), node(0, 0)]], circles);
    expect(marks).toHaveLength(1);
    expect(marks[0].index).toBe(1);
  });

  it("radiates leader lines away from the used circles' centroid", () => {
    // Circles at x = 0 and x = 200: centroid x = 100, so the left circle's
    // leader points left (angle π) and the right circle's points right.
    const marks = computeHairlineMarks([[node(0, 0), node(2, 0), node(0, 0)]], circles);
    const [left, right] = marks;
    expect(left.angle).toBeCloseTo(Math.PI, 6);
    expect(right.angle).toBeCloseTo(0, 6);
  });

  it("places the badge a leader length past the rim", () => {
    const marks = computeHairlineMarks([[node(2, 0)]], circles);
    const mark = marks[0];
    const knobDist = Math.hypot(
      mark.knobCenter.x - mark.circle.x,
      mark.knobCenter.y - mark.circle.y,
    );
    expect(knobDist).toBeCloseTo(mark.circle.r + HAIRLINE_LEADER_LENGTH + HAIRLINE_KNOB_R, 6);
    const lineEndDist = Math.hypot(
      mark.lineEnd.x - mark.circle.x,
      mark.lineEnd.y - mark.circle.y,
    );
    expect(lineEndDist).toBeLessThan(knobDist - HAIRLINE_KNOB_R);
    expect(lineEndDist).toBeGreaterThan(mark.circle.r);
  });

  it("returns empty for empty sequences", () => {
    expect(computeHairlineMarks([], circles)).toEqual([]);
  });
});
