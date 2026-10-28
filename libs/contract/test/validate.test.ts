import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { action, multiImage, slider } from "mosaic/tool-registry";
import type { ToolModule } from "mosaic/tool";
import { toolSourceFromFile } from "./helpers/node-tool-source.js";
import { validateTool, type ValidationFinding } from "../src/validate.js";

const fixturesDir = fileURLToPath(new URL("./fixtures", import.meta.url));

function rules(findings: ValidationFinding[]): string[] {
  return findings.map((f) => f.rule);
}

const validateFixture = async (name: string) => {
  const tool = await toolSourceFromFile(join(fixturesDir, name, "tool.ts"));
  return validateTool(tool.source, (await tool.loadModule()) as ToolModule);
};

describe("validateTool", () => {
  it("accepts a valid Tool with every rule silent", async () => {
    expect(await validateFixture("valid-tool")).toEqual([]);
  });

  it("reports a bare zod property as R2, naming the control", async () => {
    const errors = await validateFixture("broken-r2-bare");
    const r2 = errors.find((e) => e.rule === "R2");
    expect(r2?.control).toBe("n");
    expect(r2?.message).toMatch(/Mosaic control helper/);
  });

  it("accepts a Manifest built by a second zod instance — the shape duck check, not instanceof", async () => {
    const prop = slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" });
    const errors = validateTool(
      'export default function render(a) { void a.values.speed; void a.values["speed"]; }',
      // Stands in for a zod object the validator's own zod copy never
      // constructed: only .shape and the Symbol.for metadata cross over.
      { controls: { shape: { speed: prop } }, default: () => {} },
    );
    expect(errors).toEqual([]);
  });

  it("reports a non-schema controls export as R2", async () => {
    const errors = await validateFixture("broken-r2-not-schema");
    expect(rules(errors)).toEqual(["R2"]);
  });

  it("reports a Control whose metadata lacks a section as R2", async () => {
    const errors = await validateFixture("broken-r2-section");
    expect(rules(errors)).toEqual(["R2"]);
    expect(errors[0]?.control).toBe("speed");
    expect(errors[0]?.message).toMatch(/non-empty section/);
  });

  it("reports a non-function default export as R3", async () => {
    const errors = await validateFixture("broken-r3");
    // With no render at all, the declared Control is also unwired (R5).
    expect(rules(errors)).toEqual(["R3", "R5"]);
  });

  it("reports out-of-range and malformed defaults as R4 per control", async () => {
    const errors = await validateFixture("broken-r4-defaults");
    expect(rules(errors)).toEqual(["R4", "R4"]);
    expect(errors[0]?.control).toBe("speed");
    expect(errors[0]?.message).toMatch(/default 9/);
    expect(errors[1]?.control).toBe("ink");
  });

  it("accepts action and multiImage controls as helper-declared Manifest entries", () => {
    const controls = z.object({
      press: action(undefined, { default: 0, label: "Press", section: "Input" }),
      gallery: multiImage({ max: 2 }, { default: [], label: "Gallery", section: "Image" }),
    });
    const errors = validateTool(
      'export default function render(a) { void a.values.press; void a.values["press"]; void a.values.gallery; void a.values["gallery"]; }',
      { controls, default: () => {} },
    );
    expect(errors).toEqual([]);
  });

  it("reports an action default other than 0 as R4 — a press count starts at zero", async () => {
    const errors = await validateFixture("broken-r4-action");
    expect(rules(errors)).toEqual(["R4"]);
    expect(errors[0]?.control).toBe("press");
    expect(errors[0]?.message).toMatch(/default 5/);
  });

  it("reports a multiImage default beyond max or with non-data-URL entries as R4", async () => {
    const errors = await validateFixture("broken-r4-multiimage");
    expect(rules(errors)).toEqual(["R4", "R4"]);
    expect(errors[0]?.control).toBe("gallery");
    expect(errors[0]?.message).toMatch(/at most 1 images/);
    expect(errors[1]?.control).toBe("logo");
    expect(errors[1]?.message).toMatch(/data URL/);
  });

  it("reports a declared-but-unreferenced control as R5", async () => {
    const errors = await validateFixture("broken-r5-unwired");
    const r5 = errors.find((e) => e.rule === "R5");
    expect(r5?.control).toBe("unusedSeed");
  });

  it("reports banned sources of variability as R6", async () => {
    const errors = await validateFixture("broken-r6-banned");
    expect(rules(errors)).toEqual(["R6", "R6"]);
    expect(errors[0]?.message).toMatch(/Math\.random/);
    expect(errors[1]?.message).toMatch(/Date\.now/);
  });

  it("reports banned identifiers found in source text alone, without a module", () => {
    const errors = validateTool(
      "const t = performance.now(); export default () => t;",
      // A module with neither export — R2 and R3 fire alongside R6.
      {},
    );
    expect(rules(errors)).toEqual(["R2", "R3", "R6"]);
  });

  it("reports an invalid control id as R7", async () => {
    const errors = await validateFixture("broken-r7-ids");
    const r7 = errors.find((e) => e.rule === "R7");
    expect(r7?.control).toBe("2fast");
  });

  it("rejects a reserved word as a control id", () => {
    const controls = z.object({
      class: slider({ min: 0, max: 5 }, { default: 1, label: "Class", section: "Grid" }),
    });
    const errors = validateTool("", { controls, default: () => {} });
    const r7 = errors.find((e) => e.rule === "R7");
    expect(r7?.control).toBe("class");
    expect(r7?.message).toMatch(/reserved word/);
  });
});
