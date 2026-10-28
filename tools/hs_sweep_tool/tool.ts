import { z, slider, seed } from "mosaic/tool-registry";
import type { RenderArgs } from "mosaic/tool";

export const name = "HS Sweep";

export const controls = z.object({
  cols: slider({ min: 4, max: 40, step: 1 }, { default: 17, label: "Cols", section: "Grid" }),
  noiseScale: slider({ min: 1, max: 10, step: 0.005 }, { default: 10, label: "Noise Scale", section: "Noise" }),
  seed: seed(undefined, { default: 3100, label: "Seed", section: "Noise" }),
  rotationIntensity: slider({ min: 0, max: 90, step: 1 }, { default: 0, label: "Rotation Intensity", section: "Jitter" }),
  translateIntensity: slider({ min: 0, max: 100, step: 1 }, { default: 18, label: "Translate Intensity", section: "Jitter" }),
  scaleIntensity: slider({ min: 0, max: 1.4, step: 0.05 }, { default: 0, label: "Scale Intensity", section: "Jitter" }),
});

export const kind = "static";

// Seeded 3D value noise: shuffled lattice hashes, quintic-fade trilinear blend.
// The graph feeds the seed control into the noise node's time input, so the
// seed picks the z slice.
function makeField(rand: () => number) {
  const perm = new Uint8Array(512);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

  function lattice(ix: number, iy: number, iz: number): number {
    const h = perm[(perm[(perm[ix & 255] + (iy & 255)) & 255] + (iz & 255)) & 255];
    return h / 127.5 - 1;
  }
  function fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  return function noise(x: number, y: number, z: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = fade(x - ix);
    const fy = fade(y - iy);
    const fz = fade(z - iz);
    const c000 = lattice(ix, iy, iz);
    const c100 = lattice(ix + 1, iy, iz);
    const c010 = lattice(ix, iy + 1, iz);
    const c110 = lattice(ix + 1, iy + 1, iz);
    const c001 = lattice(ix, iy, iz + 1);
    const c101 = lattice(ix + 1, iy, iz + 1);
    const c011 = lattice(ix, iy + 1, iz + 1);
    const c111 = lattice(ix + 1, iy + 1, iz + 1);
    const x00 = c000 + fx * (c100 - c000);
    const x10 = c010 + fx * (c110 - c010);
    const x01 = c001 + fx * (c101 - c001);
    const x11 = c011 + fx * (c111 - c011);
    const y0 = x00 + fy * (x10 - x00);
    const y1 = x01 + fy * (x11 - x01);
    return y0 + fz * (y1 - y0);
  };
}

export default function render(args: RenderArgs<z.infer<typeof controls>>): void {
  const { ctx, width, height, values } = args;
  const { cols, noiseScale, rotationIntensity, translateIntensity, scaleIntensity, seed: rand } = values;

  const noiseAt = makeField(rand);

  // Nominal sheet: spacing 50 cells at cols=17 span exactly 850, matching the
  // preview's viewBox; the grid crops to the canvas with no padding.
  const spacing = 50;
  const u = width / (cols * spacing);
  const cellW = width / cols;
  const cellH = height / cols;
  const rad = (rotationIntensity * Math.PI) / 180;

  // Value-noise blends rarely reach +-1; the gain lifts the field so offsets
  // span the same ~2..33 nominal band the preview shows.
  const gain = 1.35;
  const scale = noiseScale * 0.0005;

  ctx.fillStyle = "#1a1a1a";

  for (let j = 0; j < cols; j++) {
    for (let i = 0; i < cols; i++) {
      const nx0 = (i - (cols - 1) / 2) * spacing;
      const ny0 = (j - (cols - 1) / 2) * spacing;
      // Mid-lattice z: a fully blended slice keeps the field mean near zero,
      // so average ink matches the preview instead of drifting with the seed.
      const raw = noiseAt(nx0 * scale, ny0 * scale, 0.5);
      const noiseA = 2 * gain * raw;
      const factor = 1 - noiseA / 2;

      const x = i * cellW;
      const y = j * cellH;

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, cellW, cellH);
      ctx.clip();
      ctx.translate(x + cellW / 2, y + cellH / 2);
      ctx.translate(translateIntensity * factor * u, translateIntensity * factor * u);
      if (rotationIntensity !== 0) ctx.rotate(rad * factor);
      const sc = 1 - factor * scaleIntensity;
      if (sc !== 1) ctx.scale(sc, sc);
      const half = 25 * u;
      ctx.fillRect(-half, -half, 2 * half, 2 * half);
      ctx.restore();
    }
  }
}
