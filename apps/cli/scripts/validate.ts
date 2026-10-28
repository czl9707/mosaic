/** The `validate` command: check a Tool directory against the Contract. */

import type { ToolModule } from "mosaic/tool";
import { validateTool, type ValidationFinding } from "mosaic/validate";
import { toolSourceFromFile } from "../src/helper/tool-source-file.ts";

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
// finding; validate is pure over the loaded module.
async function findingsFor(toolPath: string): Promise<ValidationFinding[]> {
  const tool = await toolSourceFromFile(toolPath);
  let mod: ToolModule;
  try {
    mod = (await tool.loadModule()) as ToolModule;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return [{ rule: "R1", message: `tool.ts failed to import: ${detail}` }];
  }
  return validateTool(tool.source, mod);
}

export async function main(argv: readonly string[]): Promise<number> {
  const asJson = argv.includes("--json");
  const positional = argv.filter((a) => a !== "--json");

  if (positional.length !== 1 || !positional[0]) {
    console.error("usage: mosaic validate <tool-dir> [--json]");
    return 2;
  }

  const toolPath = `${positional[0]}/tool.ts`;
  let findings: ValidationFinding[];
  try {
    findings = await findingsFor(toolPath);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    findings = [{ rule: "R1", message: `${toolPath} could not be read: ${detail}` }];
  }

  if (asJson) {
    console.log(JSON.stringify(findings, null, 2));
  } else {
    printHuman(findings);
  }
  return findings.length === 0 ? 0 : 1;
}
