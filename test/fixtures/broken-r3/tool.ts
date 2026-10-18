import { z } from "zod";
import { slider } from "blocks/tool";

export const controls = z.object({
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed" }),
});

export default 42;
