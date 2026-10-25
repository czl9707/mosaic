import { z } from "zod";
import { slider } from "blocks/tool-registry";

export const controls = z.object({
  speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" }),
});

export default 42;
