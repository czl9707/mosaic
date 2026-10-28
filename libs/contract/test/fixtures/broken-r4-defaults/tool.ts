import { z } from "zod";
import { slider, color } from "mosaic/tool-registry";

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 1 }, { default: 9, label: "Speed", section: "Motion" }),
  ink: color(undefined, { default: "blue", label: "Ink", section: "Color" }),
});

export default function render(args: any): void {
  const { ctx, values } = args;
  ctx.fillStyle = values.ink;
  ctx.fillRect(0, 0, values.speed * 10, 10);
}
