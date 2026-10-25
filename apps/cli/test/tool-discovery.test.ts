import { describe, expect, it } from "vitest";
import { toToolList, toolNameFromPath } from "../src/helper/tool-discovery.ts";

// Known-good literals: the Tools root and key shapes the discovery glob
// produces for it. Expected values below are written by hand, never computed
// by the code under test.
const ROOT = "/home/user/project/tools";

describe("toToolList", () => {
  it("maps glob keys to name + root entries, sorted by name", () => {
    const entries = toToolList(
      {
        "./spiral/tool.ts": async () => ({}),
        "./arc/tool.ts": async () => ({}),
      },
      ROOT,
    );
    expect(entries).toEqual([
      { name: "arc", root: ROOT },
      { name: "spiral", root: ROOT },
    ]);
  });

  it("rejects a glob key that is not <dir>/tool.ts", () => {
    expect(() => toToolList({ "./arc/index.ts": async () => ({}) }, ROOT)).toThrow();
    expect(() => toToolList({ "arc/tool.ts": async () => ({}) }, ROOT)).toThrow();
  });
});

describe("toolNameFromPath", () => {
  it("reads the Tool name from the directory under the root", () => {
    expect(toolNameFromPath("/home/user/project/tools/arc/tool.ts", ROOT)).toBe("arc");
  });

  it("reads the Tool name for a helper file inside a Tool directory", () => {
    expect(toolNameFromPath("/home/user/project/tools/arc/util.ts", ROOT)).toBe("arc");
  });

  it("rejects a path outside any Tool directory", () => {
    expect(() => toolNameFromPath("/home/user/project/tools/tool.ts", ROOT)).toThrow();
    expect(() => toolNameFromPath("/elsewhere/arc/tool.ts", ROOT)).toThrow();
  });
});
