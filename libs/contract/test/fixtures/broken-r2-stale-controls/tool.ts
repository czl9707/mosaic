import { z } from "zod";

// Stale surface: the Manifest lives in manifest.json now; a controls export
// here is an R2 finding with the migration pointer.
export const controls = z.object({
  speed: z.number(),
});

export default function render(args: any): void {
  void args.values.speed;
  void args.values["speed"];
}
