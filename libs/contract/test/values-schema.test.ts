import { describe, expect, it } from "vitest";
import { controlValueSchema, valuesSchemaOf } from "../src/values-schema.js";
import type { ControlDescriptor } from "mosaic/tool";

describe("controlValueSchema", () => {
  it("bounds slider values to min/max and step alignment", () => {
    const s = controlValueSchema({
      id: "speed", type: "slider", min: 0, max: 5, step: 0.1,
      default: 1, label: "Speed", section: "Motion",
    });
    expect(s.parse(1)).toBe(1);
    expect(s.parse(5)).toBe(5);
    expect(() => s.parse(6)).toThrow();
    expect(() => s.parse(1.05)).toThrow(/step/);
  });

  it("holds the plain value shapes: toggle, color, text, select enum, font list", () => {
    expect(
      controlValueSchema({ id: "g", type: "toggle", default: true, label: "G", section: "S" }).parse(false),
    ).toBe(false);
    const c = controlValueSchema({ id: "h", type: "color", default: "#33ccff", label: "H", section: "S" });
    expect(c.parse("#33CCFF")).toBe("#33CCFF");
    expect(() => c.parse("blue")).toThrow();
    expect(
      controlValueSchema({ id: "t", type: "text", default: "", label: "T", section: "S" }).parse("hi"),
    ).toBe("hi");
    const sel = controlValueSchema({ id: "sh", type: "select", options: ["a", "b"], default: "a", label: "Sh", section: "S" });
    expect(sel.parse("b")).toBe("b");
    expect(() => sel.parse("z")).toThrow();
    const f = controlValueSchema({ id: "f", type: "font", default: "Georgia", label: "F", section: "S" });
    expect(f.parse("Impact")).toBe("Impact");
    expect(() => f.parse("Not A Font")).toThrow();
  });

  it("parses the fill union and rejects kind/value mismatches", () => {
    const fill = controlValueSchema({ id: "bg", type: "fill", default: { kind: "color", value: "#111111" }, label: "B", section: "S" });
    expect(fill.parse({ kind: "color", value: "#11111180" })).toEqual({ kind: "color", value: "#11111180" });
    expect(fill.parse({ kind: "image", value: "data:image/png;base64,iVBORw0KGgo=" })).toEqual({
      kind: "image",
      value: "data:image/png;base64,iVBORw0KGgo=",
    });
    expect(() => fill.parse({ kind: "color", value: "red" })).toThrow();
    expect(() => fill.parse({ kind: "none" })).toThrow();
  });

  it("leaves the image slot optional and caps multiImage at max", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const img = controlValueSchema({ id: "stamp", type: "image", label: "Stamp", section: "S" });
    expect(img.parse(undefined)).toBeUndefined();
    expect(img.parse(png)).toBe(png);
    expect(() => img.parse("https://example.com/x.png")).toThrow();

    const gallery = controlValueSchema({ id: "gal", type: "multiImage", max: 2, default: [], label: "G", section: "S" });
    expect(gallery.parse([png])).toEqual([png]);
    expect(() => gallery.parse([png, png, png])).toThrow();
    expect(() => gallery.parse(["https://example.com/x.png"])).toThrow();
  });

  it("parses a seed slot to a per-frame random stream seeded by the stored integer", () => {
    const seed = controlValueSchema({ id: "count", type: "seed", default: 1, label: "C", section: "S" });
    expect(() => seed.parse(-1)).toThrow(/non-negative/);
    expect(() => seed.parse(1.5)).toThrow(/integer/);
    const sevenA = seed.parse(7) as () => number;
    const sevenB = seed.parse(7) as () => number;
    expect([sevenA(), sevenA(), sevenA()]).toEqual([sevenB(), sevenB(), sevenB()]);
    const eight = seed.parse(8) as () => number;
    expect([eight(), eight(), eight()]).not.toEqual([sevenA(), sevenA(), sevenA()]);
  });

  it("keeps an action slot a plain non-negative integer count", () => {
    const press = controlValueSchema({ id: "pop", type: "action", default: 0, label: "P", section: "S" });
    expect(press.parse(0)).toBe(0);
    expect(press.parse(7)).toBe(7);
    expect(() => press.parse(-1)).toThrow(/non-negative/);
    expect(() => press.parse(1.5)).toThrow(/integer/);
  });

  it("a multiImage slot caps at its max when declared, and sets none when omitted", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const capped = controlValueSchema({ id: "g", type: "multiImage", max: 2, default: [], label: "G", section: "S" });
    expect(() => capped.parse([png, png, png])).toThrow(/at most 2 images/);
    const open = controlValueSchema({ id: "g", type: "multiImage", default: [], label: "G", section: "S" });
    expect(open.parse([png, png, png])).toEqual([png, png, png]);
  });

  it("builds the whole value set keyed by Control id, seed slots included", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const values = valuesSchemaOf({
      controls: [
        { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion" },
        { id: "hue", type: "color", default: "#33ccff", label: "Hue", section: "Color" },
        { id: "count", type: "seed", default: 3, label: "Count", section: "Random" },
        { id: "stamp", type: "image", label: "Stamp", section: "Image" },
      ],
    });
    const parsed = values.parse({ speed: 2, hue: "#33ccff", count: 5, stamp: png });
    expect(parsed.speed).toBe(2);
    expect(parsed.hue).toBe("#33ccff");
    expect(parsed.stamp).toBe(png);
    expect(typeof parsed.count).toBe("function");
    const streamOf = (slot: unknown): (() => number) => {
      if (typeof slot !== "function") throw new Error("expected a seed stream function");
      return slot as () => number;
    };
    const a = values.parse({ speed: 2, hue: "#33ccff", count: 5, stamp: png });
    const b = values.parse({ speed: 2, hue: "#33ccff", count: 6, stamp: png });
    const streamA = streamOf(a.count);
    const streamB = streamOf(b.count);
    expect([streamA(), streamA()]).not.toEqual([streamB(), streamB()]);
    expect(() => values.parse({ speed: 9, hue: "#33ccff", count: 5, stamp: png })).toThrow();
    expect(() => values.parse({ hue: "#33ccff", count: 5, stamp: png })).toThrow();
  });
});
