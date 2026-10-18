import { z } from "zod";
import { slider } from "blocks/tool";

// `n` is a bare zod schema — no Blocks helper metadata.
export const controls = z.object({
  n: z.number(),
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed" }),
});

export default function render(frame: any): void {
  const { ctx, width, values } = frame;
  ctx.fillRect(0, 0, width * values.speed, 10);
}
