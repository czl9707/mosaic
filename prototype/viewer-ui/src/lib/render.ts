import { hashSeed, mulberry32, type FillValue, type Values } from "./mock";

function fillTo(fill: FillValue | undefined, fallback: string): string | null {
  if (!fill) return null;
  if (fill.kind === "color") return fill.value;
  void fallback;
  return null; // image fills draw as dark placeholder below
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#202020";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#3f3f3f";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, h);
  ctx.moveTo(w, 0);
  ctx.lineTo(0, h);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#737373";
  ctx.font = "12px sans-serif";
  ctx.fillText("image fill", 12, h - 12);
}

export function drawTool(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  toolId: string,
  values: Values,
) {
  const bg = values.bg as FillValue | undefined;
  const background = fillTo(bg, "#111111");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  } else if (bg?.kind === "image") {
    drawPlaceholder(ctx, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  if (toolId === "orbit-rings") {
    const speed = (values.speed as number) ?? 1;
    const hue = (values.hue as string) ?? "#33ccff";
    const seed = hashSeed((values.rings as string) ?? "orbit-7");
    const style = (values.style as string) ?? "rings";
    const random = mulberry32(seed);
    const cx = w / 2;
    const cy = h / 2;

    const ringCount = (seed % 23) + 1;
    for (let ring = 1; ring <= ringCount; ring++) {
      const radius = (Math.min(w, h) / 2.4) * (ring / ringCount);
      const count = 6 + ring * 4;
      const spin = time * speed * (ring % 2 === 0 ? 1 : -0.6);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + spin + random() * 0.2;
        const dotSize = style === "dots" ? 2 + random() * 4 : 2.5;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        ctx.beginPath();
        ctx.arc(x, y, dotSize, 0, Math.PI * 2);
        ctx.fillStyle = hue;
        ctx.fill();
      }
    }
    if (values.showAxis) {
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
    }
    ctx.fillStyle = hue;
    ctx.font = "11px sans-serif";
    ctx.fillText(String(values.caption ?? ""), 12, 20);
    return;
  }

  if (toolId === "wave-grid") {
    const cols = (values.cols as number) ?? 16;
    const amplitude = (values.amplitude as number) ?? 0.5;
    const fg = (values.fg as string) ?? "#e2e8f0";
    const seed = hashSeed((values.phase as string) ?? "phase-3");
    const random = mulberry32(seed);
    const phases = Array.from({ length: cols }, () => random() * Math.PI * 2);
    const gap = w / (cols + 1);
    const barW = gap * 0.55;
    ctx.fillStyle = fg;
    for (let i = 0; i < cols; i++) {
      const wave = Math.sin(time * 2 + phases[i]) * amplitude;
      const barH = Math.abs(wave) * (h * 0.35) + h * 0.08;
      ctx.fillRect(gap * (i + 1) - barW / 2, h - barH, barW, barH);
    }
    ctx.font = `12px ${(values.glyph as string) ?? "Menlo"}, monospace`;
    ctx.fillText(String(values.label ?? ""), 12, 20);
  }
}
