/** The `studio` command (docs/studio.md §1): serve the Studio web UI over the Tools root. */

import { homedir } from "node:os";
import { join } from "node:path";
import { load, resolveToolsRoot, UsageError } from "./tools-root.ts";
import { startDevServer } from "./launcher.ts";

export async function main(argv: readonly string[]): Promise<void> {
  const registryPath = join(homedir(), ".mosaic", "registry.json");
  try {
    const toolsRoot = resolveToolsRoot(argv, process.cwd(), registryPath);
    // The upsert left the opened root at the front; the rest of the registry
    // feeds the sidebar. Roots are absolute and pruned on read.
    const toolsRoots = [toolsRoot, ...load(registryPath).filter((root) => root !== toolsRoot)];
    const studio = await startDevServer(toolsRoots);
    console.log(`Studio on ${studio.url}`);
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(err.message);
      process.exit(2);
    }
    throw err;
  }
  // The dev server keeps the process alive; serving until the user stops it.
}
