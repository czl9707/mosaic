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
