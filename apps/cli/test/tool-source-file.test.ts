import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toolSourceFromFile } from "../src/helper/tool-source-file.ts";

describe("toolSourceFromFile", () => {
  it("throws for a missing tool.ts", async () => {
    await expect(toolSourceFromFile(join("no-such-dir", "tool.ts"))).rejects.toThrow(/ENOENT/);
  });
});
