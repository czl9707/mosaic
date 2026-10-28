/**
 * Pure mapping over the discovery glob result (docs/studio.md §3): no I/O,
 * so the tests need no server. Serve-side URL schemes live with the loaders
 * that fetch those URLs.
 */

// Cross-file contract: the plugin joins this name under the Tools root as
// its discovery module id (src/plugins/tools-root-plugin.ts).
export const DISCOVERY_MODULE = "__mosaic-tools.discovery.ts";

export type DiscoveredTool = {
  name: string;
  root: string;
};

export function byName(a: { name: string }, b: { name: string }): number {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

export function toolNameFromKey(key: string): string {
  const parts = key.split("/");
  if (parts.length !== 3 || parts[0] !== "." || parts[2] !== "tool.ts") {
    throw new Error(`mosaic studio: unexpected discovery glob key "${key}"`);
  }
  return parts[1];
}

// Sorted so the sidebar order is stable across rediscoveries. One root per
// call; the caller concatenates roots in registry order.
export function toToolList(
  glob: Record<string, () => Promise<unknown>>,
  toolsRoot: string,
): DiscoveredTool[] {
  return Object.keys(glob)
    .map((key) => ({ name: toolNameFromKey(key), root: toolsRoot }))
    .sort(byName);
}

export function toolNameFromPath(path: string, toolsRoot: string): string {
  const prefix = `${toolsRoot}/`;
  if (!path.startsWith(prefix)) {
    throw new Error(`mosaic studio: "${path}" is not under the Tools root "${toolsRoot}"`);
  }
  const rest = path.slice(prefix.length);
  const parts = rest.split("/");
  if (parts.length < 2) {
    throw new Error(`mosaic studio: "${path}" is not inside a Tool directory`);
  }
  return parts[0];
}
