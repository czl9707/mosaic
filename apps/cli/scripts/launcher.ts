/**
 * The dev-server launcher (docs/studio.md §1, §3); the Tools root comes in
 * via the shared tools-root plugin.
 */

import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";

export type StartedStudio = { url: string; close: () => Promise<void> };

const appRoot = fileURLToPath(new URL("..", import.meta.url));

// vite.config.ts is evaluated inside createServer; this is the only channel
// that gets the CLI's roots to the plugin and the fs allow-list. The opened
// root comes first; the rest feed the sidebar.
export const TOOLS_ROOTS_ENV = "MOSAIC_STUDIO_ROOTS";

export async function startDevServer(toolsRoots: readonly string[]): Promise<StartedStudio> {
  if (toolsRoots.length === 0) {
    throw new Error("mosaic studio: no Tools root to serve");
  }
  process.env[TOOLS_ROOTS_ENV] = JSON.stringify(toolsRoots);
  const server = await createServer({ root: appRoot });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) {
    throw new Error("mosaic studio: the dev server reported no local URL");
  }
  return {
    url,
    close: async () => {
      await server.close();
      closeConnections(server.httpServer);
    },
  };
}

function closeConnections(httpServer: ViteDevServer["httpServer"]): void {
  if (httpServer === null) return;
  if (!("closeAllConnections" in httpServer)) {
    // The launcher never enables Vite's http2 mode; reaching this is a bug.
    throw new Error("mosaic studio: the dev server is not an HTTP/1.1 server");
  }
  httpServer.closeAllConnections();
}
