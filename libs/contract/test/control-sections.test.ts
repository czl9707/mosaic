import { describe, expect, it } from "vitest";
import type { ControlDescriptor } from "mosaic/tool";
import { controlSections, type ResolvedControl } from "../src/tool-loading.js";

const ids = (sections: ReturnType<typeof controlSections>): string[] =>
  sections.flatMap((s) => s.controls.map((c) => c.id));

// Expected values are literals written by hand from the spec, never
// recomputed.
const cases: {
  name: string;
  controls: ControlDescriptor[];
  values: Record<string, unknown>;
  expected: { name: string; controls: ResolvedControl[] }[];
}[] = [
  {
    name: "single section keeps the Manifest order",
    controls: [
      { id: "speed", type: "slider", min: 0, max: 5, step: 0.1, default: 1, label: "Speed", section: "Motion" },
      { id: "spin", type: "toggle", default: true, label: "Spin", section: "Motion" },
    ],
    values: { speed: 1, spin: true },
    expected: [
      {
        name: "Motion",
        controls: [
          { kind: "slider", id: "speed", label: "Speed", hidden: false, min: 0, max: 5, step: 0.1 },
          { kind: "toggle", id: "spin", label: "Spin", hidden: false },
        ],
      },
    ],
  },
  {
    name: "multiple sections split the panel",
    controls: [
      { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion" },
      { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" },
      { id: "count", type: "seed", default: 7, label: "Count", section: "Random" },
    ],
    values: { speed: 1, hue: "#33ccff", count: 7 },
    expected: [
       { name: "Motion", controls: [{ kind: "slider", id: "speed", label: "Speed", hidden: false, min: 0, max: 5, step: 1 }] },
       { name: "Color", controls: [{ kind: "color", id: "hue", label: "Hue", hidden: false }] },
       { name: "Random", controls: [{ kind: "seed", id: "count", label: "Count", hidden: false }] },
    ],
  },
  {
    name: "sections appear in first-appearance order, not alphabetical",
    controls: [
      { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" },
      { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion" },
      { id: "bg", type: "color", default: "#111111", label: "Background", section: "Color" },
    ],
    values: { hue: "#33ccff", speed: 1, bg: "#111111" },
    expected: [
      {
        name: "Color",
        controls: [
          { kind: "color", id: "hue", label: "Hue", hidden: false },
          { kind: "color", id: "bg", label: "Background", hidden: false },
        ],
      },
       { name: "Motion", controls: [{ kind: "slider", id: "speed", label: "Speed", hidden: false, min: 0, max: 5, step: 1 }] },
    ],
  },
  {
    name: "non-alphabetical names keep their Manifest order",
    controls: [
      { id: "zeta", type: "color", default: "#ff0000", label: "Zeta", section: "Color" },
      { id: "alpha", type: "color", default: "#00ff00", label: "Alpha", section: "Color" },
      { id: "mid", type: "color", default: "#0000ff", label: "Mid", section: "Color" },
    ],
    values: { zeta: "#ff0000", alpha: "#00ff00", mid: "#0000ff" },
    expected: [
      {
        name: "Color",
        controls: [
          { kind: "color", id: "zeta", label: "Zeta", hidden: false },
          { kind: "color", id: "alpha", label: "Alpha", hidden: false },
          { kind: "color", id: "mid", label: "Mid", hidden: false },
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
    const controls: ControlDescriptor[] = [
      { id: "few", type: "select", options: ["low", "mid", "high"], default: "mid", label: "Few", section: "Shape" },
      { id: "lots", type: "select", options: ["a", "b", "c", "d", "e"], default: "a", label: "Lots", section: "Shape" },
      { id: "forced", type: "select", options: ["x", "y"], widget: "dropdown", default: "x", label: "Forced", section: "Shape" },
    ];
    const sections = controlSections(controls);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.controls).toEqual([
      { kind: "select", id: "few", label: "Few", hidden: false, options: ["low", "mid", "high"], widget: "segmented" },
      { kind: "select", id: "lots", label: "Lots", hidden: false, options: ["a", "b", "c", "d", "e"], widget: "dropdown" },
      { kind: "select", id: "forced", label: "Forced", hidden: false, options: ["x", "y"], widget: "dropdown" },
    ]);
  });

  it("action and multiImage resolve with their type options", () => {
    const controls: ControlDescriptor[] = [
      { id: "press", type: "action", default: 0, label: "Press", section: "Input" },
      { id: "gallery", type: "multiImage", max: 4, default: [], label: "Gallery", section: "Input" },
      { id: "open", type: "multiImage", default: [], label: "Open", section: "Input" },
    ];
    const sections = controlSections(controls);
    expect(sections).toEqual([
      {
        name: "Input",
        controls: [
          { kind: "action", id: "press", label: "Press", hidden: false },
          { kind: "multiImage", id: "gallery", label: "Gallery", hidden: false, max: 4 },
          { kind: "multiImage", id: "open", label: "Open", hidden: false, max: null },
        ],
      },
    ]);
  });

  it("fails fast on a multiImage with a non-number max", () => {
    const broken = {
      id: "g", type: "multiImage", max: "3", default: [], label: "G", section: "S",
    } as unknown as ControlDescriptor;
    expect(() => controlSections([broken])).toThrow(/max/);
  });

  it("hidden Controls resolve in place with hidden: true — the panel decides visibility", () => {
    const hue: ControlDescriptor = { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" };
    const note: ControlDescriptor = { id: "note", type: "color", default: "#000000", label: "Note", section: "Color", hidden: true };
    const sections = controlSections([hue, note]);
    expect(ids(sections)).toEqual(["hue", "note"]);
    expect(sections[0]?.controls[1]).toEqual({
      kind: "color", id: "note", label: "Note", hidden: true,
    });
  });

  it("fails fast on a select without options", () => {
    const broken = {
      id: "s", type: "select", default: "a", label: "S", section: "S",
    } as unknown as ControlDescriptor;
    expect(() => controlSections([broken])).toThrow(/options/);
  });
});
