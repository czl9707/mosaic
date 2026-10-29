import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type StartedStudio, startDevServer } from "../scripts/launcher.ts";

// Fixture: a Tools root with one Tool directory (docs/contract.md §1).
const workDir = mkdtempSync(join(tmpdir(), "mosaic-manifest-write-"));
const toolsRoot = join(workDir, "tools");

let studio: StartedStudio;

beforeAll(async () => {
  const toolDir = join(toolsRoot, "demo");
  mkdirSync(toolDir, { recursive: true });
  writeFileSync(join(toolDir, "tool.ts"), "export default () => {};\n");
  studio = await startDevServer([toolsRoot]);
}, 60_000);

afterAll(async () => {
  await studio.close();
  rmSync(workDir, { recursive: true, force: true });
});

describe("manifest write endpoint", () => {
  it("rejects a tool name that escapes the Tools root or carries path separators, writing nothing", async () => {
    for (const tool of ["../outside", "nested/inner", "back\\slash", ".."]) {
      const res = await fetch(new URL(`/mosaic/manifest?tool=${encodeURIComponent(tool)}`, studio.url), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ controls: [] }),
      });
      expect(res.status, tool).toBe(400);
    }
    expect(() => readFileSync(join(workDir, "outside", "manifest.json"))).toThrow();
    expect(() => readFileSync(join(toolsRoot, "nested", "inner", "manifest.json"))).toThrow();
  });

  it("rejects an unknown Tool with a clear error status, writing nothing", async () => {
    const missing = await fetch(new URL("/mosaic/manifest?tool=ghost", studio.url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ controls: [] }),
    });
    expect(missing.status).toBe(404);

    // A directory without a contract file is not a Tool (docs/contract.md §1).
    mkdirSync(join(toolsRoot, "empty"));
    const notATool = await fetch(new URL("/mosaic/manifest?tool=empty", studio.url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ controls: [] }),
    });
    expect(notATool.status).toBe(404);
    expect(() => readFileSync(join(toolsRoot, "ghost", "manifest.json"))).toThrow();
    expect(() => readFileSync(join(toolsRoot, "empty", "manifest.json"))).toThrow();
  });

  it("POST writes a Tool's manifest.json pretty-printed with a trailing newline and answers the written path", async () => {
    const manifest = {
      name: "Orbit Rings",
      kind: "motion",
      controls: [
        { id: "speed", type: "slider", min: 0, max: 5, step: 0.1, default: 1, label: "Speed", section: "Motion" },
      ],
    };
    const res = await fetch(new URL("/mosaic/manifest?tool=demo", studio.url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(manifest),
    });
    expect(res.status).toBe(200);

    const { path } = (await res.json()) as { path: string };
    expect(path).toBe(join(toolsRoot, "demo", "manifest.json"));

    const written = readFileSync(path, "utf8");
    // The file holds the parsed (canonical) Manifest: pretty-printed, with a
    // trailing newline — key order is the meta-schema's, not the body's.
    expect(written.endsWith("\n")).toBe(true);
    expect(written).toBe(`${JSON.stringify(JSON.parse(written), null, 2)}\n`);
    expect(JSON.parse(written)).toEqual(manifest);
  });

  it("rejects a body the Manifest meta-schema refuses, writing nothing", async () => {
    const before = readFileSync(join(toolsRoot, "demo", "manifest.json"), "utf8");
    const res = await fetch(new URL("/mosaic/manifest?tool=demo", studio.url), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        controls: [{ id: "x", type: "knob", default: 1, label: "X", section: "S" }],
      }),
    });
    expect(res.status).toBe(400);
    expect(readFileSync(join(toolsRoot, "demo", "manifest.json"), "utf8")).toBe(before);
  });
});
