import { describe, expect, it } from "vitest";
import {
  CURATED_FONTS,
  color,
  fill,
  font,
  image,
  readControlMeta,
  seed,
  select,
  slider,
  text,
  toggle,
} from "blocks/tool-registry";

const metaOf = (schema: unknown) => {
  const meta = readControlMeta(schema);
  if (!meta) throw new Error("expected Blocks metadata on schema");
  return meta;
};

describe("control helpers", () => {
  it("attach Blocks metadata to the schema", () => {
    const s = slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" });
    expect(metaOf(s)).toMatchObject({
      type: "slider",
      typeOptions: { min: 0, max: 5, step: 0.1 },
      default: 1,
      label: "Speed",
      section: "Motion",
    });
  });

  it("require a default in common options", () => {
    expect(() => color(undefined, {} as never)).toThrow(/default/);
  });

  it("slider enforces range and step alignment", () => {
    const s = slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" });
    expect(s.parse(1)).toBe(1);
    expect(s.parse(5)).toBe(5);
    expect(() => s.parse(6)).toThrow();
    expect(() => s.parse(1.05)).toThrow(/step/);
  });

  it("reject a slider whose min exceeds its max", () => {
    expect(() => slider({ min: 5, max: 0 }, { default: 1, label: "Speed", section: "Motion" })).toThrow(/min/);
    expect(() => slider({ min: 0, max: 5, step: 0 }, { default: 1, label: "Speed", section: "Motion" })).toThrow(/step/);
  });

  it("color accepts #rrggbb in either case, nothing longer or named", () => {
    const c = color(undefined, { default: "#33ccff", label: "Ink", section: "Color" });
    expect(c.parse("#33ccff")).toBe("#33ccff");
    expect(() => c.parse("blue")).toThrow();
    expect(c.parse("#33CCFF")).toBe("#33CCFF");
    expect(() => c.parse("#33ccff0")).toThrow();
  });

  it("select infers segmented vs dropdown and honors an override", () => {
    const few = select({ options: ["a", "b", "c"] }, { default: "a", label: "Few", section: "Style" });
    const many = select({ options: ["a", "b", "c", "d", "e"] }, { default: "e", label: "Many", section: "Style" });
    const forced = select({ options: ["a", "b", "c"], widget: "dropdown" }, { default: "a", label: "Forced", section: "Style" });
    expect(metaOf(few).typeOptions).toMatchObject({ widget: "segmented" });
    expect(metaOf(many).typeOptions).toMatchObject({ widget: "dropdown" });
    expect(metaOf(forced).typeOptions).toMatchObject({ widget: "dropdown" });
    expect(few.parse("b")).toBe("b");
    expect(() => few.parse("z")).toThrow();
    expect(() => select({ options: ["only"] }, { default: "only", label: "Only", section: "Style" })).toThrow(/two/);
  });

  it("text carries the multiline type option", () => {
    const t = text({ multiline: true }, { default: "hi", label: "Title", section: "Text" });
    expect(metaOf(t).typeOptions).toEqual({ multiline: true });
    expect(t.parse("hello")).toBe("hello");
  });

  it("fill parses color (with optional alpha) and image, rejects mismatches", () => {
    const f = fill(undefined, { default: { kind: "color", value: "#111111" }, label: "Background", section: "Color" });
    expect(f.parse({ kind: "color", value: "#111111" })).toEqual({ kind: "color", value: "#111111" });
    expect(f.parse({ kind: "color", value: "#11111180" })).toEqual({ kind: "color", value: "#11111180" });
    expect(f.parse({ kind: "image", value: "data:image/png;base64,iVBORw0KGgo=" })).toEqual({
      kind: "image",
      value: "data:image/png;base64,iVBORw0KGgo=",
    });
    expect(() => f.parse({ kind: "color", value: "red" })).toThrow();
    expect(() => f.parse({ kind: "color", value: "#111111800" })).toThrow();
    expect(() => f.parse({ kind: "none" })).toThrow();
    expect(() => f.parse({ kind: "gradient" })).toThrow();
  });

  it("image is optional when no default is given", () => {
    const withDefault = image(undefined, { default: "data:image/png;base64,iVBORw0KGgo=", label: "Stamp", section: "Image" });
    const without = image(undefined, { label: "Stamp", section: "Image" });
    expect(withDefault.parse(undefined)).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(without.parse(undefined)).toBeUndefined();
    expect(() => without.parse("https://example.com/x.png")).toThrow();
  });

  it("image enforces the common options like every other helper", () => {
    expect(() => image(undefined, { label: "Stamp", section: "Image" } as never)).not.toThrow();
    expect(() => image(undefined, { section: "Image" } as never)).toThrow(/label/);
    expect(() => image(undefined, { label: "Stamp" } as never)).toThrow(/section/);
  });

  it("font accepts only the curated list", () => {
    const f = font(undefined, { default: "Georgia", label: "Font", section: "Text" });
    expect(f.parse("Impact")).toBe("Impact");
    expect(() => f.parse("Not A Font")).toThrow();
    expect(CURATED_FONTS.length).toBeGreaterThan(0);
  });

  it("seed accepts non-negative integers only", () => {
    const s = seed(undefined, { default: 1, label: "Seed", section: "Random" });
    expect(s.parse(0)).toBe(0);
    expect(() => s.parse(-1)).toThrow(/non-negative/);
    expect(() => s.parse(1.5)).toThrow(/integer/);
  });

  it("toggle and hidden metadata round-trip", () => {
    const t = toggle(undefined, { default: false, label: "Grid", section: "Grid", hidden: true });
    expect(metaOf(t)).toMatchObject({
      type: "toggle",
      label: "Grid",
      section: "Grid",
      hidden: true,
      default: false,
    });
    expect(t.parse(undefined)).toBe(false);
  });

  it("require a non-empty label in common options", () => {
    expect(() => toggle(undefined, { default: false } as never)).toThrow(/label/);
    expect(() => toggle(undefined, { default: false, label: "" } as never)).toThrow(/label/);
  });

  it("require a non-empty section in common options", () => {
    expect(() => toggle(undefined, { default: false, label: "Grid" } as never)).toThrow(/section/);
    expect(() => toggle(undefined, { default: false, label: "Grid", section: "" })).toThrow(/section/);
    expect(() => toggle(undefined, { default: false, label: "Grid", section: "  " })).toThrow(/section/);
  });
});
