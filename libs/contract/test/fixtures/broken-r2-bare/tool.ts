import { z } from "zod";
import { slider } from "blocks/tool-registry";

export const controls = z.object({
  n: z.number(),
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" }),
});

export default function render(args: any): void {
  const { ctx, width, values } = args;
  ctx.fillRect(0, 0, width * values.speed, 10);
}
