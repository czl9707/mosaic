import { z } from "zod";
import { action } from "mosaic/tool-registry";

export const controls = z.object({
  press: action(undefined, { default: 5, label: "Press", section: "Input" }),
});

export default function render(args: any): void {
  void args.values.press;
}
