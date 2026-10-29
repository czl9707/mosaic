import { describe, expect, it } from "vitest";
import type { ControlDescriptor, ToolSource } from "mosaic/tool";
import { loadTool } from "../src/tool-loading.js";

// In-memory sources: the loader's behavior is independent of where the
// source text, module, and Manifest data come from. The default text
// references "speed" twice so R5 stays silent unless a test wants it.
const source = (
  mod: unknown,
  text = "const speed = 1; export default (args) => { void args.values.speed; void args.values[\"speed\"]; };",
): ToolSource => ({
  source: text,
  loadModule: async () => mod as Record<string, unknown>,
});

const manifest = () =>
  ({
    name: "Orbit Rings",
    kind: "motion",
    controls: [
      { id: "speed", type: "slider", min: 0, max: 5, default: 1, label: "Speed", section: "Motion" },
    ],
  }) as unknown;

const idsOf = (controls: ControlDescriptor[]) => controls.map((c) => c.id);

describe("loadTool", () => {
  it("loads a valid Tool: findings empty, the descriptor array keeps panel order, render present", async () => {
    const render = () => {};
    const tool = await loadTool("demo", source({ default: render }), manifest());
    expect(tool.name).toBe("demo");
    expect(tool.findings).toEqual([]);
    expect(idsOf(tool.controls)).toEqual(["speed"]);
    expect(tool.render).toBe(render);
  });

  it("a module that cannot load is R1 — the loader's finding — and nothing throws", async () => {
    const tool = await loadTool(
      "boom",
      {
        source: "",
        loadModule: async () => {
          throw new Error("boom at import");
        },
      },
      manifest(),
    );
    expect(tool.findings).toEqual([
      { rule: "R1", message: expect.stringMatching(/boom at import/) },
    ]);
    expect(tool.controls).toEqual([]);
    expect(tool.render).toBeUndefined();
  });

  it("a broken module does not hide a broken Manifest: R1 and R2 together (docs/contract.md §6)", async () => {
    const tool = await loadTool(
      "boom",
      {
        source: "",
        loadModule: async () => {
          throw new Error("boom at import");
        },
      },
      { controls: "no" },
    );
    expect(tool.findings.map((f) => f.rule)).toEqual(["R1", "R2"]);
  });

  it("anything but \"static\" loads as motion — even when the Manifest's kind is not a string", async () => {
    const tool = await loadTool("demo", source({ default: () => {} }), {
      controls: [],
      kind: "interactive",
    });
    expect(tool.findings).toEqual([]);
    expect(tool.kind).toBe("motion");
  });

  it("a non-function default export keeps the Manifest: R3 from validate, render simply absent", async () => {
    const tool = await loadTool("no-render", source({ default: 42 }), manifest());
    expect(tool.findings.map((f) => f.rule)).toEqual(["R3"]);
    expect(idsOf(tool.controls)).toEqual(["speed"]);
    expect(tool.render).toBeUndefined();
  });

  it("an invalid Manifest is R2 — never a crash — with empty controls and motion kind", async () => {
    const tool = await loadTool("broken", source({ default: () => {} }), { controls: "no" });
    expect(tool.findings.map((f) => f.rule)).toEqual(["R2"]);
    expect(tool.controls).toEqual([]);
    expect(tool.kind).toBe("motion");
  });

  it("a missing Manifest is R2 with empty controls", async () => {
    const tool = await loadTool("absent", source({ default: () => {} }), undefined);
    expect(tool.findings.map((f) => f.rule)).toEqual(["R2"]);
    expect(tool.controls).toEqual([]);
  });

  it("kind reads the Manifest: \"static\" stays, anything else loads as \"motion\"", async () => {
    const still = await loadTool("still", source({ default: () => {} }), {
      controls: [],
      kind: "static",
    });
    expect(still.kind).toBe("static");

    const moving = await loadTool("moving", source({ default: () => {} }), manifest());
    expect(moving.kind).toBe("motion");

    const wrongValue = await loadTool("wrong", source({ default: () => {} }), {
      controls: [],
      kind: "STILL",
    });
    expect(wrongValue.kind).toBe("motion");
  });

  it("displayName comes from the Manifest's name when usable, else the directory name", async () => {
    const named = await loadTool("orbit-rings", source({ default: () => {} }), manifest());
    expect(named.name).toBe("orbit-rings");
    expect(named.displayName).toBe("Orbit Rings");

    const blank = await loadTool("blank", source({ default: () => {} }), {
      name: "   ",
      controls: [],
    });
    expect(blank.displayName).toBe("blank");

    const absent = await loadTool("absent", source({ default: () => {} }), { controls: [] });
    expect(absent.displayName).toBe("absent");
  });
});
