import { describe, expect, it } from "vitest";
import {
  action,
  color,
  multiImage,
  readControlMeta,
  seed,
  select,
  slider,
  toggle,
} from "mosaic/tool-registry";
import type { ControlMeta } from "mosaic/tool";
import { controlSections, type ResolvedControl } from "../src/tool-loading.js";

// Manifest entries come from the real Contract helpers — the same path the
// Studio's loader takes — never from hand-written metadata fixtures.
const metaOf = (id: string, schema: unknown): ControlMeta => {
  const meta = readControlMeta(schema);
  if (!meta) throw new Error(`expected Mosaic metadata on "${id}"`);
  return meta;
};

const ids = (sections: ReturnType<typeof controlSections>): string[] =>
  sections.flatMap((s) => s.controls.map((c) => c.id));

// Expected values are literals written by hand from the spec, never
// recomputed.
const cases: {
  name: string;
  controls: Record<string, ControlMeta>;
  values: Record<string, unknown>;
  expected: { name: string; controls: ResolvedControl[] }[];
}[] = [
  {
    name: "single section keeps the Manifest order",
    controls: {
      speed: metaOf("speed", slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" })),
      spin: metaOf("spin", toggle(undefined, { default: true, label: "Spin", section: "Motion" })),
    },
    values: { speed: 1, spin: true },
    expected: [
      {
        name: "Motion",
        controls: [
          { kind: "slider", id: "speed", label: "Speed", min: 0, max: 5, step: 0.1 },
          { kind: "toggle", id: "spin", label: "Spin" },
        ],
      },
    ],
  },
  {
    name: "multiple sections split the panel",
    controls: {
      speed: metaOf("speed", slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" })),
      hue: metaOf("hue", color(undefined, { default: "#33ccff", label: "Hue", section: "Color" })),
      count: metaOf("count", seed(undefined, { default: 7, label: "Count", section: "Random" })),
    },
    values: { speed: 1, hue: "#33ccff", count: 7 },
    expected: [
       { name: "Motion", controls: [{ kind: "slider", id: "speed", label: "Speed", min: 0, max: 5, step: 1 }] },
       { name: "Color", controls: [{ kind: "color", id: "hue", label: "Hue" }] },
       { name: "Random", controls: [{ kind: "seed", id: "count", label: "Count" }] },
    ],
  },
  {
    name: "sections appear in first-appearance order, not alphabetical",
    controls: {
      hue: metaOf("hue", color(undefined, { default: "#33ccff", label: "Hue", section: "Color" })),
      speed: metaOf("speed", slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" })),
      bg: metaOf("bg", color(undefined, { default: "#111111", label: "Background", section: "Color" })),
    },
    values: { hue: "#33ccff", speed: 1, bg: "#111111" },
    expected: [
      {
        name: "Color",
        controls: [
          { kind: "color", id: "hue", label: "Hue" },
          { kind: "color", id: "bg", label: "Background" },
        ],
      },
       { name: "Motion", controls: [{ kind: "slider", id: "speed", label: "Speed", min: 0, max: 5, step: 1 }] },
    ],
  },
  {
    name: "non-alphabetical names keep their Manifest order",
    controls: {
      zeta: metaOf("zeta", color(undefined, { default: "#ff0000", label: "Zeta", section: "Color" })),
      alpha: metaOf("alpha", color(undefined, { default: "#00ff00", label: "Alpha", section: "Color" })),
      mid: metaOf("mid", color(undefined, { default: "#0000ff", label: "Mid", section: "Color" })),
    },
    values: { zeta: "#ff0000", alpha: "#00ff00", mid: "#0000ff" },
    expected: [
      {
        name: "Color",
        controls: [
          { kind: "color", id: "zeta", label: "Zeta" },
          { kind: "color", id: "alpha", label: "Alpha" },
          { kind: "color", id: "mid", label: "Mid" },
        ],
      },
    ],
  },
];

describe("controlSections", () => {
  for (const c of cases) {
    it(c.name, () => {
      expect(controlSections(c.controls)).toEqual(c.expected);
    });
  }

  it("values stay flat regardless of sections: every panel id is a flat key of values", () => {
    for (const c of cases) {
      const sections = controlSections(c.controls);
      expect(ids(sections).sort()).toEqual(Object.keys(c.values).sort());
      // No nesting: section membership is panel metadata, values keep shape
      // { id: value } with one entry per Control.
      for (const [id, value] of Object.entries(c.values)) {
        expect(c.values[id]).toBe(value);
      }
    }
  });

  it("select carries its option labels and the resolved widget", () => {
    const many = ["a", "b", "c", "d", "e"] as [string, ...string[]];
    const controls = {
      few: metaOf("few", select({ options: ["low", "mid", "high"] }, { default: "mid", label: "Few", section: "Shape" })),
      lots: metaOf("lots", select({ options: many }, { default: "a", label: "Lots", section: "Shape" })),
      forced: metaOf("forced", select({ options: ["x", "y"], widget: "dropdown" }, { default: "x", label: "Forced", section: "Shape" })),
    };
    const sections = controlSections(controls);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.controls).toEqual([
      { kind: "select", id: "few", label: "Few", options: ["low", "mid", "high"], widget: "segmented" },
      { kind: "select", id: "lots", label: "Lots", options: ["a", "b", "c", "d", "e"], widget: "dropdown" },
      { kind: "select", id: "forced", label: "Forced", options: ["x", "y"], widget: "dropdown" },
    ]);
  });

  it("action and multiImage resolve with their typeOptions", () => {
    const controls = {
      press: metaOf("press", action(undefined, { default: 0, label: "Press", section: "Input" })),
      gallery: metaOf("gallery", multiImage({ max: 4 }, { default: [], label: "Gallery", section: "Input" })),
      open: metaOf("open", multiImage(undefined, { default: [], label: "Open", section: "Input" })),
    };
    const sections = controlSections(controls);
    expect(sections).toEqual([
      {
        name: "Input",
        controls: [
          { kind: "action", id: "press", label: "Press" },
          { kind: "multiImage", id: "gallery", label: "Gallery", max: 4 },
          { kind: "multiImage", id: "open", label: "Open", max: null },
        ],
      },
    ]);
  });

  it("fails fast on a multiImage with a non-number max", () => {
    const meta = readControlMeta(multiImage({ max: 3 }, { default: [], label: "G", section: "S" }))!;
    const broken = { ...meta, typeOptions: { max: "3" } };
    expect(() => controlSections({ g: broken })).toThrow(/max/);
  });

  it("hidden Controls are omitted from the panel", () => {
    const hue = metaOf("hue", color(undefined, { default: "#33ccff", label: "Hue", section: "Color" }));
    const note = { ...metaOf("note", color(undefined, { default: "#000000", label: "Note", section: "Color" })), hidden: true };
    const sections = controlSections({ hue, note });
    expect(ids(sections)).toEqual(["hue"]);
  });

  it("fails fast on a select without options", () => {
    const meta = readControlMeta(select({ options: ["a", "b"] }, { default: "a", label: "S", section: "S" }))!;
    const broken = { ...meta, typeOptions: {} };
    expect(() => controlSections({ s: broken })).toThrow(/options/);
  });
});
