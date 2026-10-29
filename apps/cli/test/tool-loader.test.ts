import { describe, expect, it } from "vitest";
import type { ControlDescriptor, ToolSource } from "mosaic/tool";
import type { ToolGroup } from "virtual:mosaic-tools";
import { createToolLoader } from "../src/helper/tool-loader.ts";

// In-memory sources and Manifests through the loader's dependency seams — no
// fetch, no Vite, no jsdom. A missing source simulates an adapter failure
// (fetch/import throw). The source text references "speed" twice so R5 stays
// silent.
const groupsOf = (...names: string[]): ToolGroup[] => [{
  root: "/r",
  modules: Object.fromEntries(names.map((n) => [`./${n}/tool.ts`, async () => ({})])),
}];

const manifest = () => ({
  name: "Orbit Rings",
  kind: "motion",
  controls: [
    { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion" },
  ] satisfies ControlDescriptor[],
});

const SOURCE = "const speed = 1; export default (args) => { void args.values.speed; };";

// The second seam: where the loader reads each Tool's manifest.json from.
function loaderFor(
  sources: Record<string, unknown>,
  manifests: Record<string, unknown> = {},
  toolsRoot = "/r",
) {
  const sourceOf = (url: string): ToolSource => {
    const name = url.replace(/^\/@fs\/r\//, "").replace(/\/tool\.ts.*$/, "");
    if (!(name in sources)) throw new Error(`no source for ${name}`);
    return {
      source: SOURCE,
      loadModule: async () => sources[name] as Record<string, unknown>,
    };
  };
  const manifestOf = async (url: string) => {
    const name = url.replace(/^\/@fs\/r\//, "").replace(/\/manifest\.json.*$/, "");
    return manifests[name];
  };
  return createToolLoader(toolsRoot, async (url) => sourceOf(url), manifestOf);
}

describe("ToolLoader.loadAll", () => {
  it("evaluates every discovered Tool, sorted, with its folder path and Manifest", async () => {
    const render = () => {};
    const loader = loaderFor(
      { arc: { default: render }, spiral: { default: () => {} } },
      { arc: manifest(), spiral: manifest() },
    );
    const tools = await loader.loadAll(groupsOf("spiral", "arc"));
    expect(tools.map((t) => t.name)).toEqual(["arc", "spiral"]);
    expect(tools[0]?.path).toBe("/r/arc");
    expect(tools[0]?.findings).toEqual([]);
    expect(tools[0]?.render).toBe(render);
    expect(tools[0]?.displayName).toBe("Orbit Rings");
    expect(tools[0]?.controls).toEqual(manifest().controls);
    expect(tools[0]?.manifest).toEqual(manifest());
  });

  it("a source that fails at the adapter seam is an R1 Tool, never a crash — and its Manifest is still judged", async () => {
    const loader = loaderFor(
      { arc: { default: () => {} } },
      { arc: manifest() },
    );
    const tools = await loader.loadAll(groupsOf("arc", "boom"));
    const boom = tools.find((t) => t.name === "boom");
    // boom has no manifest.json either: R1 for tool.ts, R2 for the absent Manifest.
    expect(boom?.findings.map((f) => f.rule)).toEqual(["R1", "R2"]);
    expect(boom?.findings[0]?.message).toMatch(/tool\.ts failed to load/);
    expect(boom?.render).toBeUndefined();
  });

  it("a Tool whose manifest.json is absent is an R2 Tool with no Controls, never a crash", async () => {
    const loader = loaderFor({ arc: { default: () => {} } });
    const tools = await loader.loadAll(groupsOf("arc"));
    expect(tools[0]?.findings.map((f) => f.rule)).toEqual(["R2"]);
    expect(tools[0]?.findings[0]?.message).toMatch(/manifest\.json/);
    expect(tools[0]?.controls).toEqual([]);
    expect(tools[0]?.manifest).toEqual({ controls: [] });
  });

  it("a Tool in a non-opened root loads through its own root's URLs", async () => {
    const groups: ToolGroup[] = [
      { root: "/opened", modules: { "./arc/tool.ts": async () => ({}) } },
      { root: "/other", modules: { "./zed/tool.ts": async () => ({}) } },
    ];
    const fetched: string[] = [];
    const loader = createToolLoader("/opened", async (url) => {
      fetched.push(url);
      return {
        source: SOURCE,
        loadModule: async () => ({ default: () => {} }),
      };
    }, async (url) => {
      fetched.push(url);
      return manifest();
    });
    const tools = await loader.loadAll(groups);
    expect(tools.map((t) => t.path)).toEqual(["/opened/arc", "/other/zed"]);
    expect(fetched.sort()).toEqual([
      "/@fs/opened/arc/manifest.json",
      "/@fs/opened/arc/tool.ts",
      "/@fs/other/zed/manifest.json",
      "/@fs/other/zed/tool.ts",
    ]);
  });
});

describe("ToolLoader.reload", () => {
  it("re-evaluates the Tool owning the changed file", async () => {
    const latest = { mod: { default: () => "one" } as Record<string, unknown> };
    const loader = createToolLoader("/r", async () => ({
      source: SOURCE,
      loadModule: async () => latest.mod,
    }), async () => manifest());
    await loader.loadAll(groupsOf("arc"));

    latest.mod = { default: () => "two" };
    const tool = await loader.reload("/r/arc/tool.ts");
    expect(tool?.render?.({} as never)).toBe("two");
  });

  it("returns null for a file that is not a known Tool", async () => {
    const loader = loaderFor({ arc: { default: () => {} } }, { arc: manifest() });
    await loader.loadAll(groupsOf("arc"));
    expect(await loader.reload("/r/zed/tool.ts")).toBeNull();
  });

  it("drops entries removed by a later loadAll", async () => {
    const loader = loaderFor(
      { arc: { default: () => {} }, zed: { default: () => {} } },
      { arc: manifest(), zed: manifest() },
    );
    await loader.loadAll(groupsOf("arc", "zed"));
    await loader.loadAll(groupsOf("arc"));
    expect(await loader.reload("/r/zed/tool.ts")).toBeNull();
  });
});
