import { z } from "zod";
import { slider, color } from "blocks/tool";

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 1 }, { default: 9, label: "Speed" }), // above max
  ink: color(undefined, { default: "blue", label: "Ink" }), // not #rrggbb
});

export default function render(frame: any): void {
  const { ctx, values } = frame;
  ctx.fillStyle = values.ink;
  ctx.fillRect(0, 0, values.speed * 10, 10);
}
