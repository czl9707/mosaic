#!/usr/bin/env node
/** The `mosaic` entry (docs/studio.md §1): one bin, one file per command. */

import { main as studio } from "./studio.ts";
import { main as validate } from "./validate.ts";

const [command, ...rest] = process.argv.slice(2);

if (command === "studio") {
  // The dev server holds the event loop; this await spans the session.
  await studio(rest);
} else if (command === "validate") {
  process.exit(await validate(rest));
} else {
  console.error("usage: mosaic studio [root] | mosaic validate <tool-dir> [--json]");
  process.exit(2);
}
