import { z } from "zod";
import { slider, seed } from "blocks/tool-registry";

export const controls = z.object({
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" }),
  unusedSeed: seed(undefined, { default: 7, label: "Unused seed", section: "Random" }),
});

export default function render(args: any): void {
  const { ctx, width, values } = args;
  ctx.fillRect(0, 0, width * values.speed, 10);
}
