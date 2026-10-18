import { z } from "zod";
import { slider, toggle, color, text, select, fill, image, font, seed } from "blocks/tool";
import type { Frame } from "blocks/tool";

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed" }),
  showGrid: toggle(undefined, { default: false, label: "Show grid" }),
  ink: color(undefined, { default: "#33ccff", label: "Ink" }),
  title: text({ multiline: false }, { default: "blocks", label: "Title" }),
  mode: select({ options: ["dots", "lines", "rings"] }, { default: "dots", label: "Mode" }),
  bg: fill(undefined, { default: { kind: "color", value: "#111111" }, label: "Background" }),
  stamp: image(undefined, { default: "data:image/png;base64,iVBORw0KGgo=", label: "Stamp" }),
  face: font(undefined, { default: "Georgia", label: "Font" }),
  seed: seed(undefined, { default: 1, label: "Seed" }),
});

export default function render(frame: Frame): void {
  const { ctx, width, height, time, random, values } = frame;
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
