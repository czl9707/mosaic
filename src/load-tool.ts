/**
 * Filesystem adapter for Validate's ToolSource: reads tool.ts from a path and
 * loads it as a module. The Viewer will add its own adapter (vite module
 * runner); sources from other places are their callers' concern.
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ToolSource } from "./validate.js";

/** Reads the file eagerly; a missing file throws (ENOENT) to the caller. */
export async function loadToolFromFile(toolPath: string): Promise<ToolSource> {
  const source = await readFile(toolPath, "utf8");
  const url = pathToFileURL(resolve(toolPath));
  return {
    source,
    loadModule: async () => {
      // Cache-buster: re-validating an edited Tool in one process must see
      // the new module, not a stale ESM cache entry.
      const bust = `?validate=${process.hrtime.bigint()}`;
      return (await import(url.href + bust)) as Record<string, unknown>;
    },
  };
}
