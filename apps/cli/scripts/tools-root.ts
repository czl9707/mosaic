/**
 * Tools-root resolution (docs/studio.md §1): the registry of absolute root
 * paths at ~/.blocks/registry.json, and the argv → root decision `studio`
 * makes before anything starts.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** The CLI prints the message and exits 2. */
export class UsageError extends Error {}

export const DEFAULT_TOOLS_DIR = "tools";

export function load(registryPath: string): string[] {
  if (!existsSync(registryPath)) return [];
  return prune(registryPath);
}

export function prune(registryPath: string): string[] {
  const roots = read(registryPath).filter((root) => existsSync(root));
  write(registryPath, roots);
  return roots;
}

function read(registryPath: string): string[] {
  return JSON.parse(readFileSync(registryPath, "utf8")) as string[];
}

export function upsert(registryPath: string, root: string): void {
  const absRoot = resolve(root);
  const roots = load(registryPath).filter((entry) => entry !== absRoot);
  write(registryPath, [absRoot, ...roots]);
}

export function pick(registryPath: string): string | undefined {
  return load(registryPath)[0];
}

function write(registryPath: string, roots: string[]): void {
  mkdirSync(dirname(registryPath), { recursive: true });
  writeFileSync(registryPath, `${JSON.stringify(roots, null, 2)}\n`);
}

// A directory is a Tools root when at least one child carries a tool.ts —
// an empty `tools/` skeleton is not one.
function hasToolEntry(dir: string): boolean {
  if (!existsSync(dir)) return false;
  return readdirSync(dir, { withFileTypes: true }).some(
    (entry) => entry.isDirectory() && existsSync(join(dir, entry.name, "tool.ts")),
  );
}

export function resolveToolsRoot(
  argv: readonly string[],
  cwd: string,
  registryPath: string,
): string {
  if (argv.length > 1) {
    throw new UsageError("usage: studio [root]");
  }
  if (argv.length === 1) {
    const root = resolve(cwd, argv[0]);
    if (!existsSync(root)) {
      throw new UsageError(`blocks studio: Tools root "${root}" does not exist`);
    }
    upsert(registryPath, root);
    return root;
  }
  // Bare invocation works where it is run: the directory the user is in is
  // the one they mean. The registry is memory for the sidebar, never the
  // default picker.
  const root =
    [cwd, join(cwd, DEFAULT_TOOLS_DIR)].find(hasToolEntry) ??
    pick(registryPath) ??
    resolve(cwd, DEFAULT_TOOLS_DIR);
  upsert(registryPath, root);
  return root;
}
