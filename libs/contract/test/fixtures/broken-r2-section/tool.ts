import { z } from "zod";
import { CONTROL_META, slider } from "mosaic/tool-registry";

// Helpers cannot produce a sectionless Control (they require section), so it
// is deleted by hand: R2 is the enforcement layer for JS Tools, where no TS
// compile error catches it first.
const stale = slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" });
const meta = (stale as unknown as Record<PropertyKey, unknown>)[CONTROL_META] as Record<
  string,
  unknown
>;
delete meta.section;

export const controls = z.object({ speed: stale });

export default function render(frame: any): void {
  const { ctx, width, values } = frame;
  ctx.fillRect(0, 0, width * values.speed, 10);
}
