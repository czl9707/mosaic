import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toolSourceFromFile } from "./helpers/node-tool-source.js";
import type { ToolModule } from "../src/tool.js";
import { validateTool } from "../src/validate.js";

describe("a Tool directory outside the package", () => {
  it("shares the Contract instance: helpers validate as Mosaic schema, not bare zod (R2)", async () => {
    const root = await mkdtemp(join(tmpdir(), "mosaic-external-tools-"));
    const dir = join(root, "dither");
    await mkdir(dir);
    await writeFile(
      join(dir, "tool.ts"),
      [
        `import { z, slider } from "mosaic/tool-registry";`,
        ``,
        `export const controls = z.object({`,
        `  speed: slider({ min: 0, max: 5, step: 1 }, { default: 1, label: "Speed", section: "Motion" }),`,
        `});`,
        ``,
        `export default function render(args) {`,
        `  return args.values.speed;`,
        `}`,
        ``,
      ].join("\n"),
    );
    const tool = await toolSourceFromFile(join(dir, "tool.ts"));
    const errors = validateTool(tool.source, (await tool.loadModule()) as ToolModule);
    expect(errors).toEqual([]);
  });
});
