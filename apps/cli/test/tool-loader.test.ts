import { describe, expect, it } from "vitest";
import type { ToolSource } from "mosaic/tool";
import { z, slider } from "mosaic/tool-registry";
import type { ToolGroup } from "virtual:mosaic-tools";
import { createToolLoader } from "../src/helper/tool-loader.ts";

// In-memory sources through the loader's dependency seam — no fetch, no
// Vite, no jsdom. A missing source simulates an adapter failure
// (fetch/import throw). Modules carry a real Manifest so validate stays
// quiet; the source text references "speed" twice so R5 stays silent.
const groupsOf = (...names: string[]): ToolGroup[] => [{
  root: "/r",
  modules: Object.fromEntries(names.map((n) => [`./${n}/tool.ts`, async () => ({})])),
}];

const manifest = () =>
  z.object({
    speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" }),
  });

const SOURCE = "const speed = 1; export default (args) => { void args.values.speed; };";

function loaderFor(sources: Record<string, unknown>, toolsRoot = "/r") {
  const sourceOf = (url: string): ToolSource => {
    const name = url.replace(/^\/@fs\/r\//, "").replace(/\/tool\.ts.*$/, "");
    if (!(name in sources)) throw new Error(`no source for ${name}`);
    return {
      source: SOURCE,
      loadModule: async () => sources[name] as Record<string, unknown>,
    };
  };
  return createToolLoader(toolsRoot, async (url) => sourceOf(url));
}

describe("ToolLoader.loadAll", () => {
  it("evaluates every discovered Tool, sorted, with its folder path", async () => {
    const render = () => {};
    const loader = loaderFor({
      arc: { controls: manifest(), default: render },
      spiral: { controls: manifest(), default: () => {} },
    });
    const tools = await loader.loadAll(groupsOf("spiral", "arc"));
    expect(tools.map((t) => t.name)).toEqual(["arc", "spiral"]);
    expect(tools[0]?.path).toBe("/r/arc");
    expect(tools[0]?.findings).toEqual([]);
    expect(tools[0]?.render).toBe(render);
  });

  it("a source that fails at the adapter seam is an R1 Tool, never a crash", async () => {
    const loader = loaderFor({ arc: { controls: manifest(), default: () => {} } });
    const tools = await loader.loadAll(groupsOf("arc", "boom"));
    const boom = tools.find((t) => t.name === "boom");
    expect(boom?.findings).toEqual([
      { rule: "R1", message: expect.stringMatching(/tool\.ts failed to load/) },
    ]);
    expect(boom?.render).toBeUndefined();
  });

  it("a Tool in a non-opened root loads through its own root's URL", async () => {
    const groups: ToolGroup[] = [
      { root: "/opened", modules: { "./arc/tool.ts": async () => ({}) } },
      { root: "/other", modules: { "./zed/tool.ts": async () => ({}) } },
    ];
    const fetched: string[] = [];
    const loader = createToolLoader("/opened", async (url) => {
      fetched.push(url);
      return {
        source: SOURCE,
        loadModule: async () => ({ controls: manifest(), default: () => {} }),
      };
    });
    const tools = await loader.loadAll(groups);
    expect(tools.map((t) => t.path)).toEqual(["/opened/arc", "/other/zed"]);
    expect(fetched.sort()).toEqual(["/@fs/opened/arc/tool.ts", "/@fs/other/zed/tool.ts"]);
  });
});

describe("ToolLoader.reload", () => {
  it("re-evaluates the Tool owning the changed file", async () => {
    const latest = { mod: { controls: manifest(), default: () => "one" } as Record<string, unknown> };
    const loader = createToolLoader("/r", async () => ({
      source: SOURCE,
      loadModule: async () => latest.mod,
    }));
    await loader.loadAll(groupsOf("arc"));

    latest.mod = { controls: manifest(), default: () => "two" };
    const tool = await loader.reload("/r/arc/tool.ts");
    expect(tool?.render?.({} as never)).toBe("two");
  });

  it("returns null for a file that is not a known Tool", async () => {
    const loader = loaderFor({ arc: { default: () => {} } });
    await loader.loadAll(groupsOf("arc"));
    expect(await loader.reload("/r/zed/tool.ts")).toBeNull();
  });

  it("drops entries removed by a later loadAll", async () => {
    const loader = loaderFor({ arc: { default: () => {} }, zed: { default: () => {} } });
    await loader.loadAll(groupsOf("arc", "zed"));
    await loader.loadAll(groupsOf("arc"));
    expect(await loader.reload("/r/zed/tool.ts")).toBeNull();
  });
});
