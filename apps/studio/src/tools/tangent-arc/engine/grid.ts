import type { GridCircle } from "./loop.ts";

/** Places the cols × rows circle matrix centered in the viewport. */
export function computeGridCircles({
  cols,
  rows,
  dx,
  dy,
  radius,
  width,
  height,
}: {
  cols: number;
  rows: number;
  dx: number;
  dy: number;
  radius: number;
  width: number;
  height: number;
}): GridCircle[] {
  const originX = width / 2 - ((cols - 1) * dx) / 2;
  const originY = height / 2 - ((rows - 1) * dy) / 2;

  const circles: GridCircle[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      circles.push({
        col,
        row,
        key: `${col},${row}`,
        x: originX + col * dx,
        y: originY + row * dy,
        r: radius,
      });
    }
  }
  return circles;
}

/** Cell boundaries of the reference grid: each circle and each gap between
 * neighbouring circles gets its own cell, so a cols × rows circle matrix has
 * up to (2·cols−1) × (2·rows−1) cells. Rules extend to the viewport edges.
 * When r = cell/2 the gap cell collapses to zero width; its shared boundary
 * is emitted once. */
export function computeGridRules(circles: GridCircle[]): { xs: number[]; ys: number[] } {
  const xs = new Set<number>();
  const ys = new Set<number>();
  for (const c of circles) {
    if (c.row === 0) {
      xs.add(round6(c.x - c.r));
      xs.add(round6(c.x + c.r));
    }
    if (c.col === 0) {
      ys.add(round6(c.y - c.r));
      ys.add(round6(c.y + c.r));
    }
  }
  const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);
  return { xs: sorted(xs), ys: sorted(ys) };
}

/** Floats land on cell centers, but rounding guards the Set dedupe. */
function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}
