import { z } from "zod";
import { slider, seed } from "blocks/tool";

export const controls = z.object({
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed" }),
  unusedSeed: seed(undefined, { default: 7, label: "Unused seed" }), // declared, never referenced below
});

export default function render(frame: any): void {
  const { ctx, width, values } = frame;
  ctx.fillRect(0, 0, width * values.speed, 10);
}
