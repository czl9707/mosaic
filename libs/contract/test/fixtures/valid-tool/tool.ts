import type { RenderArgs } from "mosaic/tool";

interface Values {
  speed: number;
  showGrid: boolean;
  ink: string;
  title: string;
  mode: "dots" | "lines" | "rings";
  bg: { kind: "color"; value: string } | { kind: "image"; value: string };
  stamp?: string;
  face: string;
  rnd: () => number;
}

export default function render(args: RenderArgs<Values>): void {
  const { ctx, width, height, time, values } = args;
  const { speed, showGrid, ink, title, mode, bg, stamp, face, rnd } = values;
  ctx.clearRect(0, 0, width, height);
  if (bg.kind === "color") {
    ctx.fillStyle = bg.value;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = ink;
  ctx.font = `24px ${face}`;
  ctx.fillText(stamp ? `${title} (stamped)` : title, 10, 30);
  const n = Math.floor((speed + 1) * 10);
  for (let i = 0; i < n; i++) {
    const x = rnd() * width;
    const y = rnd() * height;
    if (mode === "dots") {
      ctx.fillRect(x, y, 4, 4);
    } else {
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + time, y);
      ctx.stroke();
    }
  }
  if (showGrid) {
    ctx.strokeStyle = ink;
    for (let x = 0; x < width; x += 40) {
      ctx.strokeRect(x, 0, 1, height);
    }
  }
}
