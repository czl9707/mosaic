/**
 * Test scaffolding: a Node ToolSource over the rule fixtures on disk. The
 * packaged src carries no file loading — the app owns the real adapter
 * (apps/cli/src/helper/tool-source-file.ts); this twin exists so the rule tests can
 * run fixture tool.ts files. A guard test holds the twin to the adapter.
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ToolSource } from "../../src/tool.js";

export function toolSourceFromFile(toolPath: string): ToolSource {
  return {
    load: async () => {
      const source = await readFile(toolPath, "utf8");
      const url = pathToFileURL(resolve(toolPath));
      const bust = `?validate=${process.hrtime.bigint()}`;
      return { source, mod: (await import(url.href + bust)) as Record<string, unknown> };
    },
  };
}
