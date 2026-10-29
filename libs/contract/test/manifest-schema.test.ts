import { describe, expect, it } from "vitest";
import { CURATED_FONTS, parseManifest } from "../src/manifest-schema.js";

describe("parseManifest", () => {
  it("accepts a well-formed Manifest and preserves Control order", () => {
    const result = parseManifest({
      name: "Orbit Rings",
      kind: "motion",
      controls: [
        { id: "speed", type: "slider", min: 0, max: 5, step: 0.1, default: 1, label: "Speed", section: "Motion" },
        { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" },
      ],
    });
    expect(result).toEqual({
      ok: true,
      manifest: {
        name: "Orbit Rings",
        kind: "motion",
        controls: [
          { id: "speed", type: "slider", min: 0, max: 5, step: 0.1, default: 1, label: "Speed", section: "Motion" },
          { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" },
        ],
      },
    });
  });

  it("rejects a non-object Manifest and a missing controls array", () => {
    for (const bad of [null, 42, "no", []]) {
      const result = parseManifest(bad);
      expect(result.ok).toBe(false);
    }
    const missing = parseManifest({ name: "Orbit Rings" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.issues.some((i) => i.path === "controls")).toBe(true);

    const notArray = parseManifest({ controls: {} });
    expect(notArray.ok).toBe(false);
  });

  it("normalizes name and kind to the ParsedManifest type — anything else is absent, a usable string is trimmed", () => {
    const garbage = parseManifest({ controls: [], name: 42, kind: "interactive" });
    expect(garbage).toEqual({ ok: true, manifest: { controls: [] } });

    const blank = parseManifest({ controls: [], name: "   ", kind: null });
    expect(blank).toEqual({ ok: true, manifest: { controls: [] } });

    const padded = parseManifest({ controls: [], name: "  Padded  ", kind: "motion" });
    expect(padded.ok && padded.manifest.name).toBe("Padded");
    expect(padded.ok && padded.manifest.kind).toBe("motion");
  });

  it("accepts one Control of every type on structure alone, without judging default values", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const controls = [
      { id: "speed", type: "slider", min: 0, max: 5, default: "not a number", label: "Speed", section: "Motion" },
      { id: "grid", type: "toggle", default: "nope", label: "Grid", section: "Motion" },
      { id: "hue", type: "color", default: "blue", label: "Hue", section: "Color" },
      { id: "title", type: "text", multiline: true, default: 7, label: "Title", section: "Text" },
      { id: "shape", type: "select", options: ["a", "b"], default: 99, label: "Shape", section: "Style" },
      { id: "bg", type: "fill", default: "junk", label: "Background", section: "Color" },
      { id: "stamp", type: "image", label: "Stamp", section: "Image" },
      { id: "font", type: "font", default: "Not A Font", label: "Font", section: "Text" },
      { id: "count", type: "seed", default: -5, label: "Count", section: "Random" },
      { id: "pop", type: "action", default: 3, label: "Pop", section: "Input" },
      { id: "gallery", type: "multiImage", max: 4, default: [], label: "Gallery", section: "Input" },
    ];
    const result = parseManifest({ controls });
    expect(result).toEqual({ ok: true, manifest: { controls } });
  });

  it("rejects an unknown Control type", () => {
    const result = parseManifest({
      controls: [{ id: "speed", type: "knob", default: 1, label: "Speed", section: "Motion" }],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.path.startsWith("controls.0"))).toBe(true);
    }
  });

  it("rejects unknown fields beyond the descriptor shape", () => {
    const result = parseManifest({
      controls: [
        { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion", tooltip: "fast" },
      ],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes("tooltip"))).toBe(true);
    }
  });

  it("rejects insane type options: slider range and step, select options and widget, multiImage max", () => {
    const cases = [
      { id: "speed", type: "slider", min: 5, max: 0, default: 1, label: "Speed", section: "Motion" },
      { id: "speed", type: "slider", min: 0, max: 5, step: 0, default: 1, label: "Speed", section: "Motion" },
      { id: "speed", type: "slider", min: 0, max: 5, step: -0.5, default: 1, label: "Speed", section: "Motion" },
      { id: "shape", type: "select", options: ["only"], default: "only", label: "Shape", section: "Style" },
      { id: "shape", type: "select", options: ["a", "b"], widget: "radio", default: "a", label: "Shape", section: "Style" },
      { id: "gallery", type: "multiImage", max: 0, default: [], label: "Gallery", section: "Input" },
      { id: "gallery", type: "multiImage", max: 2.5, default: [], label: "Gallery", section: "Input" },
    ];
    for (const control of cases) {
      const result = parseManifest({ controls: [control] });
      expect(result.ok).toBe(false);
    }
  });

  it("rejects an empty label and a whitespace-only section", () => {
    const noLabel = parseManifest({
      controls: [{ id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "", section: "Motion" }],
    });
    expect(noLabel.ok).toBe(false);
    const blankSection = parseManifest({
      controls: [{ id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "   " }],
    });
    expect(blankSection.ok).toBe(false);
  });

  it("rejects duplicate Control ids", () => {
    const hue = { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" };
    const result = parseManifest({ controls: [hue, { ...hue, label: "Tint" }] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes("hue"))).toBe(true);
    }
  });

  it("carries the curated font list the font picker offers", () => {
    expect(CURATED_FONTS).toContain("Georgia");
    expect(CURATED_FONTS.length).toBeGreaterThan(0);
  });
});
