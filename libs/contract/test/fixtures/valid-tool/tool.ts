import { z } from "zod";
import { slider, toggle, color, text, select, fill, image, font, seed } from "blocks/tool-registry";
import type { RenderArgs } from "blocks/tool";

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" }),
  showGrid: toggle(undefined, { default: false, label: "Show grid", section: "Grid" }),
  ink: color(undefined, { default: "#33ccff", label: "Ink", section: "Color" }),
  title: text({ multiline: false }, { default: "blocks", label: "Title", section: "Text" }),
  mode: select({ options: ["dots", "lines", "rings"] }, { default: "dots", label: "Mode", section: "Style" }),
  bg: fill(undefined, { default: { kind: "color", value: "#111111" }, label: "Background", section: "Color" }),
  stamp: image(undefined, { default: "data:image/png;base64,iVBORw0KGgo=", label: "Stamp", section: "Image" }),
  face: font(undefined, { default: "Georgia", label: "Font", section: "Text" }),
  seed: seed(undefined, { default: 1, label: "Seed", section: "Random" }),
});

export default function render(args: RenderArgs): void {
  const { ctx, width, height, time, random, values } = args;
  ctx.clearRect(0, 0, width, height);
  if (values.bg.kind === "color") {
    ctx.fillStyle = values.bg.value;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = values.ink;
  ctx.font = `24px ${values.face}`;
  ctx.fillText(values.stamp ? `${values.title} (stamped)` : values.title, 10, 30);
  const n = Math.floor((values.speed + 1) * 10);
  for (let i = 0; i < n; i++) {
    const x = random() * width;
    const y = random() * height;
    if (values.mode === "dots") {
      ctx.fillRect(x, y, 4, 4);
    } else {
      ctx.strokeStyle = values.ink;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + time, y);
      ctx.stroke();
    }
  }
  if (values.showGrid) {
    ctx.strokeStyle = values.ink;
    for (let x = 0; x < width; x += 40) {
      ctx.strokeRect(x, 0, 1, height);
    }
  }
}
