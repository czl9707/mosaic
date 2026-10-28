import { z } from "zod";
import { slider } from "mosaic/tool-registry";

export const controls = z.object({
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" }),
});

export default function render(args: any): void {
  const { ctx, values } = args;
  const jitter = Math.random() * values.speed;
  const stamp = Date.now();
  ctx.fillRect(stamp % 100, 0, jitter * 10, 10);
}
