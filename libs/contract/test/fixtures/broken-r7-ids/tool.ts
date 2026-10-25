import { z } from "zod";
import { slider } from "blocks/tool-registry";

export const controls = z.object({
  "2fast": slider({ min: 0, max: 5 }, { default: 1, label: "Too fast", section: "Motion" }),
});

export default function render(args: any): void {
  const { ctx, values } = args;
  ctx.fillRect(0, 0, values["2fast"] * 10, 10);
}
