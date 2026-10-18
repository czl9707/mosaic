import { z } from "zod";

export const controls = z.object({
  speed: z.number(),
