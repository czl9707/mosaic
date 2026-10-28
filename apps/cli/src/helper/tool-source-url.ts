import type { ToolSource } from "mosaic/tool";

/**
 * Browser half of the ToolSource adapter pair (docs/studio.md §5; the file
 * twin is tool-source-file.ts): validate runs unchanged in the browser on
 * fetch + dynamic import. One bust per adapter — the text and the module
 * always come from the same version of the file.
 */
export async function toolSourceFromUrl(url: string): Promise<ToolSource> {
  const busted = `${url}?t=${Date.now()}`;
  const res = await fetch(busted);
  if (!res.ok) {
    throw new Error(`mosaic studio: ${res.status} ${res.statusText} fetching ${url}`);
  }
  const source = await res.text();
  let mod: Promise<Record<string, unknown>> | null = null;
  return {
    source,
    // Validate and the Studio share one module evaluation.
    loadModule: () => (mod ??= import(/* @vite-ignore */ busted)) as Promise<Record<string, unknown>>,
  };
}
