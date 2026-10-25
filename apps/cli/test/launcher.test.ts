import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type StartedStudio, startDevServer } from "../scripts/launcher.ts";
import { DISCOVERY_MODULE } from "../src/helper/tool-discovery.ts";

// Fixture: a Tools root with one contract-valid Tool (docs/contract.md §2),
// plus a second registered root so the sidebar-union combiner is exercised.
const workDir = mkdtempSync(join(tmpdir(), "blocks-launcher-"));
const toolsRoot = join(workDir, "tools");
const secondRoot = join(workDir, "tools-other");

const VALID_TOOL = `import { z, slider } from "blocks/tool-registry";
import type { RenderArgs } from "blocks/tool";

export type Values = z.infer<typeof controls>;

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" }),
});

export default function render(args: RenderArgs): void {
  void args;
}
`;

let studio: StartedStudio;
let closed = false;

beforeAll(async () => {
  const toolDir = join(toolsRoot, "demo");
  mkdirSync(toolDir, { recursive: true });
  writeFileSync(join(toolDir, "tool.ts"), VALID_TOOL);
  const otherDir = join(secondRoot, "verse");
  mkdirSync(otherDir, { recursive: true });
  writeFileSync(join(otherDir, "tool.ts"), VALID_TOOL);
  studio = await startDevServer([toolsRoot, secondRoot]);
}, 60_000);

afterAll(async () => {
  if (!closed) await studio.close();
  rmSync(workDir, { recursive: true, force: true });
});

describe("dev-server launcher", () => {
  it("serves the Studio app", async () => {
    const res = await fetch(new URL("/", studio.url));
    expect(res.ok).toBe(true);
    expect(await res.text()).toContain('id="root"');
  });

  it("serves a Tool module from the Tools root", async () => {
    const res = await fetch(new URL(`/@fs${join(toolsRoot, "demo", "tool.ts")}`, studio.url));
    expect(res.ok).toBe(true);
    // Known-good literals from the fixture source, not recomputed anywhere.
    const body = await res.text();
    expect(body).toContain('"Speed"');
    expect(body).toContain("Motion");
  });

  it("serves a cache-busted Tool module URL (?t=) with fresh content", async () => {
    const url = `/@fs${join(toolsRoot, "demo", "tool.ts")}?t=1729`;
    const res = await fetch(new URL(url, studio.url));
    expect(res.ok).toBe(true);
    expect(await res.text()).toContain('"Speed"');
  });

  it("serves the discovery module with the Tool's /@fs URL compiled in", async () => {
    const res = await fetch(new URL(`/@fs${join(toolsRoot, DISCOVERY_MODULE)}`, studio.url));
    expect(res.ok).toBe(true);
    const body = await res.text();
    // The glob must be resolved by the server: the browser never sees the
    // pattern, only the concrete module imports.
    expect(body).not.toContain("import.meta.glob");
    expect(body).toContain(`/@fs${join(toolsRoot, "demo", "tool.ts")}`);
  });

  it("a second registered root's Tools come through the combiner module", async () => {
    const combiner = await fetch(new URL(`/@fs${join(toolsRoot, DISCOVERY_MODULE)}`, studio.url));
    expect(combiner.ok).toBe(true);
    // The combiner re-exports the other root's discovery module...
    const combinerBody = await combiner.text();
    expect(combinerBody).toContain(join(secondRoot, DISCOVERY_MODULE));
    // ...whose glob resolves that root's Tool to its /@fs URL.
    const res = await fetch(new URL(`/@fs${join(secondRoot, DISCOVERY_MODULE)}`, studio.url));
    expect(res.ok).toBe(true);
    expect(await res.text()).toContain(`/@fs${join(secondRoot, "verse", "tool.ts")}`);
    const tool = await fetch(new URL(`/@fs${join(secondRoot, "verse", "tool.ts")}`, studio.url));
    expect(tool.ok).toBe(true);
  });

  it("a Tool directory added under the root appears in the discovery module", async () => {
    const dir = join(toolsRoot, "late");
    mkdirSync(dir);
    writeFileSync(join(dir, "tool.ts"), VALID_TOOL);
    // The watcher is async; poll until the invalidated discovery module
    // reports the new Tool (deadline keeps a broken watcher from hanging).
    const deadline = Date.now() + 10_000;
    let body = "";
    while (Date.now() < deadline) {
      const res = await fetch(new URL(`/@fs${join(toolsRoot, DISCOVERY_MODULE)}`, studio.url));
      body = await res.text();
      if (body.includes(`/@fs${join(toolsRoot, "late", "tool.ts")}`)) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`discovery module never reported the added Tool; last body: ${body}`);
  });

  it("shuts down cleanly: the server stops responding after close", async () => {
    await studio.close();
    closed = true;
    await expect(fetch(studio.url)).rejects.toThrow();
  });
});
