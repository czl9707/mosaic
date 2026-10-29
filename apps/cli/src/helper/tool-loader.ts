import type { ToolSource } from "mosaic/tool";
import { MANIFEST_FILENAME } from "mosaic/manifest-schema";
import { manifestFindings } from "mosaic/validate";
import { loadTool } from "mosaic/tool-loading";
import type { ToolGroup } from "virtual:mosaic-tools";
import type { StudioTool } from "../studio";
import { DISCOVERY_MODULE, toToolList, toolNameFromPath } from "./tool-discovery.ts";
import { toolSourceFromUrl } from "./tool-source-url.ts";

/**
 * The Studio's whole loading pipeline behind one interface: discovery glob
 * maps → evaluated, validated Tools (docs/studio.md §3). Owns the /@fs URL
 * scheme, containment, and cache-busting so neither the page nor the
 * helpers repeat them.
 */
export interface ToolLoader {
  /** Evaluate every discovered Tool: groups of glob maps → sorted Tools. */
  loadAll(groups: readonly ToolGroup[]): Promise<StudioTool[]>;
  /** Cache-busted re-import of the discovery module → fresh groups. */
  rediscover(): Promise<ToolGroup[]>;
  /** Reload the Tool owning `file`; null when the file is not a known Tool. */
  reload(file: string): Promise<StudioTool | null>;
}

// A missing manifest.json is R2 data (docs/contract.md §7), never a crash:
// undefined hands loadTool exactly that case.
async function manifestFromUrl(url: string): Promise<unknown> {
  const busted = `${url}?t=${Date.now()}`;
  const res = await fetch(busted);
  if (!res.ok) return undefined;
  return JSON.parse(await res.text());
}

export function createToolLoader(
  toolsRoot: string,
  // Dependency seams for tests; the browser adapters in the app.
  toolSourceFor: (url: string) => ToolSource = toolSourceFromUrl,
  manifestFor: (url: string) => Promise<unknown> = manifestFromUrl,
): ToolLoader {
  let entries: { name: string; root: string; url: string }[] = [];

  const toolUrl = (root: string, name: string) => `/@fs${root}/${name}/tool.ts`;
  const manifestUrl = (root: string, name: string) => `/@fs${root}/${name}/${MANIFEST_FILENAME}`;

  // Contract §7 containment has two layers: loadTool contains everything
  // from a load on (adapter IO, R1, R2); this catch contains only the seams
  // around it (discovery, manifest fetch, adapter construction).
  async function loadContained(entry: { name: string; root: string; url: string }): Promise<StudioTool> {
    const path = `${entry.root}/${entry.name}`;
    const manifestData = await manifestFor(manifestUrl(entry.root, entry.name)).catch(() => undefined);
    try {
      return {
        path,
        ...(await loadTool(entry.name, toolSourceFor(entry.url), manifestData)),
      };
    } catch (err) {
      // Same shape as loadTool's own containment: the Manifest is judged as
      // data even when the surrounding seams fail (docs/contract.md §6).
      return {
        name: entry.name,
        displayName: entry.name,
        path,
        findings: [
          { rule: "R1", message: `tool.ts failed to load: ${String(err)}` },
          ...manifestFindings(manifestData),
        ],
        kind: "motion",
        manifest: { controls: [] },
      };
    }
  }

  return {
    async loadAll(groups) {
      entries = groups.flatMap((group) =>
        toToolList(group.modules, group.root).map((entry) => ({
          ...entry,
          url: toolUrl(entry.root, entry.name),
        })),
      );
      return Promise.all(entries.map(loadContained));
    },

    async rediscover() {
      const combiner = `/@fs${toolsRoot}/${DISCOVERY_MODULE}?t=${Date.now()}`;
      const mod = (await import(/* @vite-ignore */ combiner)) as { groups: ToolGroup[] };
      return mod.groups;
    },

    async reload(file) {
      const entry = entries.find((e) => e.name === toolNameFromPath(file, toolsRoot));
      return entry ? loadContained(entry) : null;
    },
  };
}
