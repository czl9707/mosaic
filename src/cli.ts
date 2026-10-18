#!/usr/bin/env node
/**
 * The blocks CLI. Slice one carries a single operation: `validate`.
 */

import { loadToolFromFile } from "./load-tool.js";
import { validateTool, type ValidateError } from "./validate.js";

function printHuman(errors: ValidateError[]): void {
  for (const e of errors) {
    const control = e.control ? ` [${e.control}]` : "";
    console.log(`  ${e.rule}${control}: ${e.message}`);
  }
  if (errors.length === 0) {
    console.log("OK — the Tool obeys the Contract");
  } else {
    console.log(`${errors.length} error${errors.length === 1 ? "" : "s"}`);
  }
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const asJson = args.includes("--json");
  const positional = args.filter((a) => a !== "--json");

  if (positional[0] !== "validate" || positional.length !== 2 || !positional[1]) {
    console.error("usage: blocks validate <tool-dir> [--json]");
    return 2;
  }

  const toolPath = `${positional[1]}/tool.ts`;
  let errors: ValidateError[];
  try {
    errors = await validateTool(await loadToolFromFile(toolPath));
  } catch (err) {
    // A missing or unreadable tool.ts is a finding, not a crash.
    const detail = err instanceof Error ? err.message : String(err);
    errors = [{ rule: "R1", message: `${toolPath} could not be read: ${detail}` }];
  }

  if (asJson) {
    console.log(JSON.stringify(errors, null, 2));
  } else {
    printHuman(errors);
  }
  return errors.length === 0 ? 0 : 1;
}

process.exit(await main());
