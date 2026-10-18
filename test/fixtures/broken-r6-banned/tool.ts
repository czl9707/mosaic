import { z } from "zod";
import { slider } from "blocks/tool";

export const controls = z.object({
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed" }),
});

export default function render(frame: any): void {
  const { ctx, values } = frame;
  const jitter = Math.random() * values.speed;
  const stamp = Date.now();
  ctx.fillRect(stamp % 100, 0, jitter * 10, 10);
}
