/**
 * File-system half of the ToolSource adapter pair (docs/studio.md §5; the
 * browser twin is tool-source-url.ts — separate files so the Node
 * imports never land in the browser bundle). Sources from other places are
 * their callers' concern.
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ToolSource } from "blocks/tool";

export async function toolSourceFromFile(toolPath: string): Promise<ToolSource> {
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
