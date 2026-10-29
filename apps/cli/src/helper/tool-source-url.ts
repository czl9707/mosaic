import type { ToolSource } from "mosaic/tool";

/**
 * Browser half of the ToolSource adapter pair (docs/studio.md §5; the file
 * twin is tool-source-file.ts — separate files so the Node imports never
 * land in the browser bundle). One bust per adapter: the raw text validate's
 * source search reads and the transpiled module render runs always come from
 * the same file version.
 */
export function toolSourceFromUrl(url: string): ToolSource {
  const busted = `${url}?t=${Date.now()}`;
  return {
    load: async () => {
      // A plain fetch of a .ts URL returns the dev server's transpiled
      // module — types erased, so validate's crude source-text search (R5,
      // R6) would judge code the Tool never wrote. The raw import serves
      // the file text itself.
      const raw = (await import(/* @vite-ignore */ `${busted}&raw`)) as { default: unknown };
      if (typeof raw.default !== "string") {
        throw new Error(`mosaic studio: raw import of ${url} did not return the file's text`);
      }
      return {
        source: raw.default,
        mod: (await import(/* @vite-ignore */ busted)) as Record<string, unknown>,
      };
    },
  };
}
