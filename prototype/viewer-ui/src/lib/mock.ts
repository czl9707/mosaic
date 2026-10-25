// Mock stand-in for the real Tool Contract (docs/contract.md): same shapes the
// Manifest produces, so the generated panel and error panel read realistically.

export type Validation = { rule: string; control?: string; message: string };

export type ControlMeta =
  | { id: string; kind: "slider"; label: string; section: string; min: number; max: number; step: number; default: number; hidden?: boolean }
  | { id: string; kind: "toggle"; label: string; section: string; default: boolean; hidden?: boolean }
  | { id: string; kind: "color"; label: string; section: string; default: string; hidden?: boolean }
  | { id: string; kind: "text"; label: string; section: string; multiline?: boolean; default: string; hidden?: boolean }
  | { id: string; kind: "select"; label: string; section: string; choices: string[]; widget?: "segmented" | "dropdown"; default: string; hidden?: boolean }
  | { id: string; kind: "fill"; label: string; section: string; default: FillValue; hidden?: boolean }
  | { id: string; kind: "image"; label: string; section: string; default?: string; hidden?: boolean }
  | { id: string; kind: "font"; label: string; section: string; default: string; hidden?: boolean }
  | { id: string; kind: "seed"; label: string; section: string; default: string; hidden?: boolean };

export type FillValue = { kind: "color"; value: string } | { kind: "image"; value: string };

export type Values = Record<string, unknown>;

export type MockTool = {
  id: string;
  name: string;
  brief: string;
  valid: boolean;
  errors: Validation[];
  controls: ControlMeta[];
};

export const CURATED_FONTS = [
  "Inter", "Georgia", "Iowan Old Style", "Palatino", "Times New Roman",
  "Arial", "Helvetica Neue", "Verdana", "Courier New", "Menlo", "Futura", "Gill Sans",
];

export const MOCK_TOOLS: MockTool[] = [
  {
    id: "orbit-rings",
    name: "orbit-rings",
    brief: "Rings of dots orbiting a center; speed, palette and density tunable.",
    valid: true,
    errors: [],
    controls: [
      { id: "speed", kind: "slider", label: "Speed", section: "Motion", min: 0, max: 5, step: 0.1, default: 1 },
      { id: "hue", kind: "color", label: "Hue", section: "Color", default: "#33ccff" },
      { id: "bg", kind: "fill", label: "Background", section: "Color", default: { kind: "color", value: "#111111" } },
      { id: "rings", kind: "seed", label: "Rings (seed)", section: "Random", default: "orbit-7" },
      { id: "style", kind: "select", label: "Dot style", section: "Style", choices: ["rings", "spokes", "dots"], widget: "segmented", default: "rings" },
      { id: "showAxis", kind: "toggle", label: "Show axis", section: "Style", default: false },
      { id: "caption", kind: "text", label: "Caption", section: "Text", multiline: true, default: "orbit-rings" },
    ],
  },
  {
    id: "wave-grid",
    name: "wave-grid",
    brief: "A grid of bars waving in time; density, fill and type tunable.",
    valid: true,
    errors: [],
    controls: [
      { id: "cols", kind: "slider", label: "Columns", section: "Motion", min: 2, max: 40, step: 1, default: 16 },
      { id: "amplitude", kind: "slider", label: "Amplitude", section: "Motion", min: 0, max: 1, step: 0.01, default: 0.5 },
      { id: "fg", kind: "color", label: "Bars", section: "Color", default: "#e2e8f0" },
      { id: "bg", kind: "fill", label: "Background", section: "Color", default: { kind: "color", value: "#1a1a2e" } },
      { id: "glyph", kind: "font", label: "Glyph font", section: "Text", default: "Menlo" },
      { id: "label", kind: "text", label: "Corner label", section: "Text", default: "wave-grid" },
      { id: "phase", kind: "seed", label: "Phase (seed)", section: "Random", default: "phase-3" },
      { id: "note", kind: "text", label: "Hidden note", section: "Text", default: "internal", hidden: true },
    ],
  },
  {
    id: "broken-circles",
    name: "broken-circles",
    brief: "Deliberately broken Tool: Validate findings rendered instead of a canvas.",
    valid: false,
    errors: [
      { rule: "R4", control: "radius", message: "Default 150 is out of range [10, 120]." },
      { rule: "R5", control: "glow", message: "Control \"glow\" is never used in tool.ts." },
      { rule: "R6", message: "tool.ts uses Math.random — all variability must flow through frame.random." },
    ],
    controls: [
      { id: "radius", kind: "slider", label: "Radius", section: "Shape", min: 10, max: 120, step: 1, default: 150 },
      { id: "stroke", kind: "color", label: "Stroke", section: "Color", default: "#ff6688" },
      { id: "glow", kind: "toggle", label: "Glow", section: "Effects", default: true },
    ],
  },
];

// FNV-1a: a seed string hashes to the uint32 the PRNG consumes.
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Deterministic PRNG so canvas output is stable per seed value.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
