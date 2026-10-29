/** The `validate` command: check a Tool directory against the Contract. */

import { readFile } from "node:fs/promises";
import type { ToolModule } from "mosaic/tool";
import { manifestFindings, validateTool, type ValidationFinding } from "mosaic/validate";
import { toolSourceFromFile } from "../src/helper/tool-source-file.ts";

// An absent or unparseable manifest.json is R2 data (broken Tool, never a
// crash) — undefined hands validateTool exactly that case.
async function manifestDataOf(toolDir: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(`${toolDir}/manifest.json`, "utf8"));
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

// Load failure (unreadable file, import throw) is R1 here — the loader's
// finding; validate is pure over the loaded module. Either way the Manifest
// is still judged as data (docs/contract.md §6).
async function findingsFor(toolDir: string): Promise<ValidationFinding[]> {
  const tool = await toolSourceFromFile(`${toolDir}/tool.ts`);
  const manifestData = await manifestDataOf(toolDir);
  let mod: ToolModule;
  try {
    mod = (await tool.loadModule()) as ToolModule;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return [{ rule: "R1", message: `tool.ts failed to import: ${detail}` }, ...manifestFindings(manifestData)];
  }
  return validateTool(tool.source, mod, manifestData);
}

export async function main(argv: readonly string[]): Promise<number> {
  const asJson = argv.includes("--json");
  const positional = argv.filter((a) => a !== "--json");

  if (positional.length !== 1 || !positional[0]) {
    console.error("usage: mosaic validate <tool-dir> [--json]");
    return 2;
  }

  const toolDir = positional[0];
  let findings: ValidationFinding[];
  try {
    findings = await findingsFor(toolDir);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    findings = [
      { rule: "R1", message: `${toolDir}/tool.ts could not be read: ${detail}` },
      ...manifestFindings(await manifestDataOf(toolDir)),
    ];
  }

  if (asJson) {
    console.log(JSON.stringify(findings, null, 2));
  } else {
    printHuman(findings);
  }
  return findings.length === 0 ? 0 : 1;
}
