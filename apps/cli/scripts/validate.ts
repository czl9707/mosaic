/** The `validate` command: check a Tool directory against the Contract. */

import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { MANIFEST_FILENAME } from "mosaic/manifest-schema";
import { loadTool } from "mosaic/tool-loading";
import type { ValidationFinding } from "mosaic/validate";
import { toolSourceFromFile } from "../src/helper/tool-source-file.ts";

// An absent or unparseable manifest.json is R2 data (broken Tool, never a
// crash) — undefined hands loadTool exactly that case.
async function manifestDataOf(toolDir: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(`${toolDir}/${MANIFEST_FILENAME}`, "utf8"));
  } catch {
    return undefined;
  }
}

function printHuman(findings: ValidationFinding[]): void {
  for (const f of findings) {
    const control = f.control ? ` [${f.control}]` : "";
    console.log(`  ${f.rule}${control}: ${f.message}`);
  }
  if (findings.length === 0) {
    console.log("OK — the Tool obeys the Contract");
  } else {
    console.log(`${findings.length} error${findings.length === 1 ? "" : "s"}`);
  }
}

// loadTool owns the whole run — adapter IO, R1, and the §6 "judge the
// Manifest with or without a loadable module" behavior — so the CLI adds
// only the directory's data.
async function findingsFor(toolDir: string): Promise<ValidationFinding[]> {
  const tool = await loadTool(
    basename(toolDir),
    toolSourceFromFile(`${toolDir}/tool.ts`),
    await manifestDataOf(toolDir),
  );
  return tool.findings;
}

export async function main(argv: readonly string[]): Promise<number> {
  const asJson = argv.includes("--json");
  const positional = argv.filter((a) => a !== "--json");

  if (positional.length !== 1 || !positional[0]) {
    console.error("usage: mosaic validate <tool-dir> [--json]");
    return 2;
  }

  const findings = await findingsFor(positional[0]);

  if (asJson) {
    console.log(JSON.stringify(findings, null, 2));
  } else {
    printHuman(findings);
  }
  return findings.length === 0 ? 0 : 1;
}
