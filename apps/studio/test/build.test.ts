import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { build } from "vite";

const appRoot = fileURLToPath(new URL("..", import.meta.url));

function jsAssets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return jsAssets(path);
    return entry.name.endsWith(".js") ? [path] : [];
  });
}

describe("production build", () => {
  it("bundles each Tool as its own code-split chunk off the registry", async () => {
    await build({ root: appRoot, logLevel: "error" });

    const assets = jsAssets(join(appRoot, "dist"));
    expect(assets.length).toBeGreaterThan(0);
    // The shell chunk carries the registry; the Tool chunk is a separate
    // lazy asset with its known-good marker literal (quoting style is the
    // minifier's).
    const bundle = assets.map((path) => readFileSync(path, "utf8")).join("\n");
    expect(bundle).not.toContain("virtual:mosaic-tools");
    const toolChunk = assets.find((path) => readFileSync(path, "utf8").includes("elastic-twine-shape.svg"));
    expect(toolChunk).toBeDefined();
    expect(toolChunk).not.toContain("registry");
  }, 120_000);
});
