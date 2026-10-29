import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ToolModule } from "mosaic/tool";
import { toolSourceFromFile } from "./helpers/node-tool-source.js";
import { validateTool, type ValidationFinding } from "../src/validate.js";

const fixturesDir = fileURLToPath(new URL("./fixtures", import.meta.url));

function rules(findings: ValidationFinding[]): string[] {
  return findings.map((f) => f.rule);
}

const validateFixture = async (name: string) => {
  const tool = await toolSourceFromFile(join(fixturesDir, name, "tool.ts"));
  const manifestData = JSON.parse(await readFile(join(fixturesDir, name, "manifest.json"), "utf8"));
  return validateTool(tool.source, (await tool.loadModule()) as ToolModule, manifestData);
};

const validate = (source: string, manifestData: unknown) =>
  validateTool(source, { default: () => {} }, manifestData);

describe("validateTool", () => {
  it("accepts a valid Tool with every rule silent", async () => {
    expect(await validateFixture("valid-tool")).toEqual([]);
  });

  it("reports an unparsable Manifest as R2 and skips the id-derived rules", async () => {
    const errors = await validateFixture("broken-r2-manifest");
    expect(rules(errors)).toEqual(["R2"]);
    expect(errors[0]?.message).toMatch(/manifest\.json/);
    expect(errors[0]?.message).toMatch(/controls\.0/);
  });

  it("reports a whitespace-only section as R2", async () => {
    const errors = await validateFixture("broken-r2-section");
    expect(rules(errors)).toEqual(["R2"]);
    expect(errors[0]?.message).toMatch(/section/);
  });

  it("reports a stale controls export as R2 with the migration pointer", async () => {
    const errors = await validateFixture("broken-r2-stale-controls");
    expect(rules(errors)).toEqual(["R2"]);
    expect(errors[0]?.message).toMatch(/Manifest moved to manifest\.json/);
    expect(errors[0]?.message).toMatch(/delete the controls export/);
  });

  it("reports a missing Manifest as R2", () => {
    const errors = validate("export default () => {};", undefined);
    expect(rules(errors)).toEqual(["R2"]);
  });

  it("reports a non-function default export as R3, and the unwired Control as R5", async () => {
    const errors = await validateFixture("broken-r3");
    expect(rules(errors)).toEqual(["R3", "R5"]);
  });

  it("reports out-of-range and malformed defaults as R4 per control", async () => {
    const errors = await validateFixture("broken-r4-defaults");
    expect(rules(errors)).toEqual(["R4", "R4"]);
    expect(errors[0]?.control).toBe("speed");
    expect(errors[0]?.message).toMatch(/default 9/);
    expect(errors[1]?.control).toBe("ink");
  });

  it("reports an action default other than 0 as R4 — a press count starts at zero", async () => {
    const errors = await validateFixture("broken-r4-action");
    expect(rules(errors)).toEqual(["R4"]);
    expect(errors[0]?.control).toBe("press");
    expect(errors[0]?.message).toMatch(/default 5/);
    expect(errors[0]?.message).toMatch(/starts at 0/);
  });

  it("reports a multiImage default beyond max or with non-data-URL entries as R4", async () => {
    const errors = await validateFixture("broken-r4-multiimage");
    expect(rules(errors)).toEqual(["R4", "R4"]);
    expect(errors[0]?.control).toBe("gallery");
    expect(errors[0]?.message).toMatch(/at most 1 images/);
    expect(errors[1]?.control).toBe("logo");
    expect(errors[1]?.message).toMatch(/data URL/);
  });

  it("accepts action and multiImage defaults that satisfy their Control type", () => {
    const errors = validate(
      'export default (args) => { void args.values.press; void args.values["press"]; void args.values.gallery; void args.values["gallery"]; }',
      {
        controls: [
          { id: "press", type: "action", default: 0, label: "Press", section: "Input" },
          { id: "gallery", type: "multiImage", max: 2, default: [], label: "Gallery", section: "Image" },
        ],
      },
    );
    expect(errors).toEqual([]);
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

  it("reports banned identifiers found in source text alone, without a module or Manifest", () => {
    const errors = validateTool(
      "const t = performance.now(); export default () => t;",
      {},
      undefined,
    );
    expect(rules(errors)).toEqual(["R2", "R3", "R6"]);
  });

  it("reports an invalid control id as R7", async () => {
    const errors = await validateFixture("broken-r7-ids");
    const r7 = errors.find((e) => e.rule === "R7");
    expect(r7?.control).toBe("2fast");
    expect(r7?.message).toMatch(/not a valid JavaScript identifier/);
  });

  it("rejects a reserved word as a control id", () => {
    const errors = validate("", {
      controls: [
        { id: "class", type: "slider", min: 0, max: 5, default: 1, label: "Class", section: "Grid" },
      ],
    });
    const r7 = errors.find((e) => e.rule === "R7");
    expect(r7?.control).toBe("class");
    expect(r7?.message).toMatch(/reserved word/);
  });
});
