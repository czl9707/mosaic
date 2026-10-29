import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { ToolModule } from "../src/tool.js";
import { toolSourceFromFile } from "./helpers/node-tool-source.js";
import { validateTool } from "../src/validate.js";

describe("a Tool directory outside the package", () => {
  it("validates from its files: tool.ts plus manifest.json, both read from disk", async () => {
    const root = await mkdtemp(join(tmpdir(), "mosaic-external-tools-"));
    const dir = join(root, "dither");
    await mkdir(dir);
    await writeFile(
      join(dir, "tool.ts"),
      [
        `import type { RenderArgs } from "mosaic/tool";`,
        ``,
        `interface Values {`,
        `  speed: number;`,
        `}`,
        ``,
        `export default function render(args: RenderArgs<Values>) {`,
        `  void args.values.speed;`,
        `  void args.values["speed"];`,
        `}`,
        ``,
      ].join("\n"),
    );
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        controls: [
          { id: "speed", type: "slider", min: 0, max: 5, step: 1, default: 1, label: "Speed", section: "Motion" },
        ],
      }),
    );
    const tool = await toolSourceFromFile(join(dir, "tool.ts"));
    const manifestData = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8"));
    const errors = validateTool(tool.source, (await tool.loadModule()) as ToolModule, manifestData);
    expect(errors).toEqual([]);
  });
});
