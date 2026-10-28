import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { ToolSource } from "mosaic/tool";
import { slider } from "mosaic/tool-registry";
import { loadTool } from "../src/tool-loading.js";

// In-memory sources: the loader's behavior is independent of where the
// source text and module come from. The default text references "speed"
// twice so R5 stays silent unless a test wants it.
const source = (
  mod: unknown,
  text = "const speed = 1; export default (args) => { void args.values.speed; };",
): ToolSource => ({
  source: text,
  loadModule: async () => mod as Record<string, unknown>,
});

const manifest = () =>
  z.object({
    speed: slider({ min: 0, max: 5 }, { default: 1, label: "Speed", section: "Motion" }),
  });

describe("loadTool", () => {
  it("loads a valid Tool: findings empty, controls extracted, render present", async () => {
    const render = () => {};
    const tool = await loadTool("demo", source({ controls: manifest(), default: render }));
    expect(tool.name).toBe("demo");
    expect(tool.findings).toEqual([]);
    expect(Object.keys(tool.controls)).toEqual(["speed"]);
    expect(tool.render).toBe(render);
  });

  it("a module that cannot load is R1 — the loader's finding — and nothing throws", async () => {
    const tool = await loadTool("boom", {
      source: "",
      loadModule: async () => {
        throw new Error("boom at import");
      },
    });
    expect(tool.findings).toEqual([
      { rule: "R1", message: expect.stringMatching(/boom at import/) },
    ]);
    expect(tool.controls).toEqual({});
    expect(tool.render).toBeUndefined();
  });

  it("a non-function default export keeps the Manifest: R3 from validate, render simply absent", async () => {
    const tool = await loadTool("no-render", source({ controls: manifest(), default: 42 }));
    expect(tool.findings.map((f) => f.rule)).toEqual(["R3"]);
    expect(Object.keys(tool.controls)).toEqual(["speed"]);
    expect(tool.render).toBeUndefined();
  });

  it("a bare-zod Manifest is R2 twice over — validate's finding and the panel's — never R1", async () => {
    const tool = await loadTool(
      "bare",
      source(
        { controls: z.object({ n: z.number() }), default: () => {} },
        "const n = 1; export default (args) => { void args.values[n]; };",
      ),
    );
    expect(tool.findings.every((f) => f.rule === "R2")).toBe(true);
    expect(tool.findings.length).toBeGreaterThanOrEqual(2);
    expect(tool.controls).toEqual({});
  });

  it("kind reads \"static\" when exported and defaults to \"motion\" otherwise", async () => {
    const withKind = await loadTool(
      "still",
      source({ controls: manifest(), kind: "static", default: () => {} }),
    );
    expect(withKind.kind).toBe("static");

    const withoutKind = await loadTool("moving", source({ controls: manifest(), default: () => {} }));
    expect(withoutKind.kind).toBe("motion");

    const wrongValue = await loadTool(
      "wrong",
      source({ controls: manifest(), kind: "STILL", default: () => {} }),
    );
    expect(wrongValue.kind).toBe("motion");

    const wrongType = await loadTool(
      "wrong-type",
      source({ controls: manifest(), kind: 7, default: () => {} }),
    );
    expect(wrongType.kind).toBe("motion");
  });

  it("displayName comes from the name export when usable, else the directory name", async () => {
    const named = await loadTool(
      "orbit-rings",
      source({ controls: manifest(), name: "Orbit Rings", default: () => {} }),
    );
    expect(named.name).toBe("orbit-rings");
    expect(named.displayName).toBe("Orbit Rings");

    const blank = await loadTool("blank", source({ controls: manifest(), name: "   ", default: () => {} }));
    expect(blank.displayName).toBe("blank");

    const wrongType = await loadTool("wrong-type", source({ controls: manifest(), name: 7, default: () => {} }));
    expect(wrongType.displayName).toBe("wrong-type");

    const absent = await loadTool("absent", source({ controls: manifest(), default: () => {} }));
    expect(absent.displayName).toBe("absent");
  });
});
