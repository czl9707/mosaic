import { z } from "zod";
import { slider } from "blocks/tool";

export const controls = z.object({
  "2fast": slider({ min: 0, max: 5 }, { default: 1, label: "Too fast" }),
});

export default function render(frame: any): void {
  const { ctx, values } = frame;
  ctx.fillRect(0, 0, values["2fast"] * 10, 10);
}
