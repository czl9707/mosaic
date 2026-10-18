import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { slider } from "blocks/tool";
import { loadToolFromFile } from "../src/load-tool.js";
import { validateTool, type ValidateError } from "../src/validate.js";

const fixturesDir = fileURLToPath(new URL("./fixtures", import.meta.url));

function rules(errors: ValidateError[]): string[] {
  return errors.map((e) => e.rule);
}

const validateFixture = async (name: string) =>
  validateTool(await loadToolFromFile(join(fixturesDir, name, "tool.ts")));

describe("validateTool", () => {
  it("accepts a valid Tool with every rule silent", async () => {
    expect(await validateFixture("valid-tool")).toEqual([]);
  });

  it("reports a throwing loader as R1 and still runs the source rules", async () => {
    const errors = await validateTool({
      source: "export default function render() { ctx.fillRect(0, 0, 1, 1); }",
      loadModule: async () => {
        throw new Error("boom at import");
      },
    });
    expect(rules(errors)).toEqual(["R1"]);
    expect(errors[0]?.message).toMatch(/boom at import/);
  });

  it("reports a syntax error as R1 via the file loader", async () => {
    const errors = await validateFixture("broken-r1-syntax");
    expect(rules(errors)).toContain("R1");
  });

  it("reports a throwing module as R1", async () => {
    const errors = await validateFixture("broken-r1-throw");
    expect(rules(errors)).toEqual(["R1"]);
    expect(errors[0]?.message).toMatch(/boom at import/);
  });

  it("reports a bare zod property as R2, naming the control", async () => {
    const errors = await validateFixture("broken-r2-bare");
    const r2 = errors.find((e) => e.rule === "R2");
    expect(r2?.control).toBe("n");
    expect(r2?.message).toMatch(/Blocks control helper/);
  });

  it("reports a non-schema controls export as R2", async () => {
    const errors = await validateFixture("broken-r2-not-schema");
    expect(rules(errors)).toEqual(["R2"]);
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

  it("reports banned identifiers found in source text alone, without a module", async () => {
    const errors = await validateTool({
      source: "const t = performance.now(); export default () => t;",
      // A module with neither export — R2 and R3 fire alongside R6.
      loadModule: async () => ({}),
    });
    expect(rules(errors)).toEqual(["R2", "R3", "R6"]);
  });

  it("reports an invalid control id as R7", async () => {
    const errors = await validateFixture("broken-r7-ids");
    const r7 = errors.find((e) => e.rule === "R7");
    expect(r7?.control).toBe("2fast");
  });

  it("rejects a reserved word as a control id", async () => {
    const controls = z.object({
      class: slider({ min: 0, max: 5 }, { default: 1, label: "Class" }),
    });
    const errors = await validateTool({
      source: "",
      loadModule: async () => ({ controls, default: () => {} }),
    });
    const r7 = errors.find((e) => e.rule === "R7");
    expect(r7?.control).toBe("class");
    expect(r7?.message).toMatch(/reserved word/);
  });
});

describe("loadToolFromFile", () => {
  it("throws for a missing tool.ts", async () => {
    await expect(loadToolFromFile(join(fixturesDir, "no-such-tool", "tool.ts"))).rejects.toThrow(
      /ENOENT/,
    );
  });
});
