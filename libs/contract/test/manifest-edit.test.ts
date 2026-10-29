import { describe, expect, it } from "vitest";
import type { ParsedManifest } from "mosaic/manifest-schema";
import { reorderControl, renameControl, setControlDefault, setControlHidden } from "../src/manifest-edit.js";

const manifest = (): ParsedManifest => ({
  name: "Orbit Rings",
  kind: "motion",
  controls: [
    { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion" },
    { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" },
  ],
});

describe("renameControl", () => {
  it("changes only the label, leaving id, values slot, and order alone", () => {
    const edited = renameControl(manifest(), "hue", "Tint");
    expect(edited.controls.map((c) => c.id)).toEqual(["speed", "hue"]);
    expect(edited.controls[1]).toMatchObject({ id: "hue", type: "color", label: "Tint" });
    expect(edited.controls[0]).toEqual(manifest().controls[0]);
  });

  it("throws on an unknown Control id", () => {
    expect(() => renameControl(manifest(), "nope", "Tint")).toThrow(/nope/);
  });

  it("rejects a blank label and stores the trimmed one — the meta-schema's constraint, held here", () => {
    expect(() => renameControl(manifest(), "hue", "   ")).toThrow(/non-empty/);
    expect(renameControl(manifest(), "hue", "  Tint  ").controls[1]?.label).toBe("Tint");
  });

  it("returns a new manifest; the input is untouched", () => {
    const original = manifest();
    const edited = renameControl(original, "hue", "Tint");
    expect(edited).not.toBe(original);
    expect(original.controls[1]?.label).toBe("Hue");
  });
});

describe("reorderControl", () => {
  it("moves one Control to the destination index, array order being panel order", () => {
    const edited = reorderControl(manifest(), "hue", 0);
    expect(edited.controls.map((c) => c.id)).toEqual(["hue", "speed"]);

    const back = reorderControl(edited, "hue", 1);
    expect(back.controls.map((c) => c.id)).toEqual(["speed", "hue"]);
  });

  it("leaves every moved Control's descriptor itself untouched", () => {
    const edited = reorderControl(manifest(), "hue", 0);
    expect(edited.controls[0]).toEqual(manifest().controls[1]);
  });

  it("returns a new manifest; the input keeps its order", () => {
    const original = manifest();
    reorderControl(original, "hue", 0);
    expect(original.controls.map((c) => c.id)).toEqual(["speed", "hue"]);
  });

  it("throws on an unknown Control id", () => {
    expect(() => reorderControl(manifest(), "nope", 0)).toThrow(/nope/);
  });
});

describe("setControlHidden", () => {
  it("pins a Control to its default by hiding it, and un-hides with false", () => {
    const hidden = setControlHidden(manifest(), "hue", true);
    expect(hidden.controls[1]).toMatchObject({ id: "hue", hidden: true });

    const shown = setControlHidden(hidden, "hue", false);
    expect(shown.controls[1]).toMatchObject({ id: "hue", hidden: false });
  });

  it("leaves other Controls alone and does not mutate the input", () => {
    const original = manifest();
    const edited = setControlHidden(original, "hue", true);
    expect(edited.controls[0]).toEqual(original.controls[0]);
    expect(original.controls[1]?.hidden).toBeUndefined();
  });

  it("throws on an unknown Control id", () => {
    expect(() => setControlHidden(manifest(), "nope", true)).toThrow(/nope/);
  });
});

describe("setControlDefault", () => {
  it("stores a value valid for the Control's type", () => {
    const edited = setControlDefault(manifest(), "hue", "#ff0000");
    expect(edited.controls[1]).toMatchObject({ id: "hue", default: "#ff0000" });
    expect(edited.controls[0]).toEqual(manifest().controls[0]);
  });

  it("throws on a value invalid for the Control's type", () => {
    expect(() => setControlDefault(manifest(), "hue", "blue")).toThrow();
    expect(() => setControlDefault(manifest(), "speed", 9)).toThrow();
  });

  it("throws on an unknown Control id", () => {
    expect(() => setControlDefault(manifest(), "nope", 1)).toThrow(/nope/);
  });

  it("does not mutate the input manifest", () => {
    const original = manifest();
    setControlDefault(original, "hue", "#ff0000");
    expect(original.controls[1]?.default).toBe("#33ccff");
  });
});
