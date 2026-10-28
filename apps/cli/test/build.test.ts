import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { build } from "vite";

const appRoot = fileURLToPath(new URL("..", import.meta.url));

// Fixture: a Tools root with one contract-valid Tool (docs/contract.md §2),
// same known-good source the launcher tests use.
const workDir = mkdtempSync(join(tmpdir(), "mosaic-build-"));
const toolsRoot = join(workDir, "tools");

const VALID_TOOL = `import { z, slider } from "mosaic/tool-registry";
import type { RenderArgs } from "mosaic/tool";

export type Values = z.infer<typeof controls>;

export const controls = z.object({
  speed: slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" }),
});

export default function render(args: RenderArgs): void {
  void args;
}
`;

function jsAssets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return jsAssets(path);
    return entry.name.endsWith(".js") ? [path] : [];
  });
}

beforeAll(() => {
  const toolDir = join(toolsRoot, "demo");
  mkdirSync(toolDir, { recursive: true });
  writeFileSync(join(toolDir, "tool.ts"), VALID_TOOL);
  process.env.MOSAIC_STUDIO_ROOTS = JSON.stringify([toolsRoot]);
});

afterAll(() => {
  delete process.env.MOSAIC_STUDIO_ROOTS;
  rmSync(workDir, { recursive: true, force: true });
});

describe("production build", () => {
  it("resolves the virtual discovery module and bundles the Tools it globs", async () => {
    await build({ root: appRoot, logLevel: "error" });

    const assets = jsAssets(join(appRoot, "dist"));
    expect(assets.length).toBeGreaterThan(0);
    const bundle = assets.map((path) => readFileSync(path, "utf8")).join("\n");
    expect(bundle).not.toContain("virtual:mosaic-tools");
    // The fixture Tool came through the discovery glob: its known-good
    // label literal is in the bundle (quoting style is the minifier's).
    expect(bundle).toContain("Speed");
    expect(bundle).toContain("Motion");
  }, 120_000);
});
