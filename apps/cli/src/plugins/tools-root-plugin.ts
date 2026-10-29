/**
 * The `mosaic:tools-root` plugin (docs/studio.md §3): serves the virtual
 * discovery modules at the registered Tools roots. Shared by the dev-server
 * launcher and vite.config.ts so dev and build resolve `virtual:mosaic-tools`
 * identically.
 */

import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, dirname, join } from "node:path";
import type { ViteDevServer } from "vite";
import { ManifestWriteError, writeManifest } from "../helper/manifest-write.ts";
import { DISCOVERY_MODULE } from "../helper/tool-discovery.ts";

export const MANIFEST_ROUTE = "/mosaic/manifest";

export const VIRTUAL_TOOLS = "virtual:mosaic-tools";

function isUnder(file: string, root: string): boolean {
  return file.startsWith(root.endsWith("/") ? root : `${root}/`);
}

function isToolEntry(file: string, toolsRoot: string): boolean {
  return basename(file) === "tool.ts" && dirname(dirname(file)) === toolsRoot;
}

// The one write-back route the Studio has: POST /mosaic/manifest?tool=<name>
// with the Manifest JSON as the body. Writes are confined to a Tool
// directory under the opened root (manifest-write.ts answers 400/404).
function mountManifestRoute(dev: ViteDevServer, toolsRoot: string): void {
  const respond = (res: ServerResponse, status: number, body: unknown): void => {
    res.statusCode = status;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
  };
  // connect strips the route prefix from req.url; the query string survives.
  dev.middlewares.use(MANIFEST_ROUTE, (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== "POST") {
      respond(res, 405, { error: `mosaic studio: ${MANIFEST_ROUTE} answers POST only` });
      return;
    }
    const toolName = new URL(req.url ?? "/", "http://local").searchParams.get("tool");
    if (toolName === null || toolName === "") {
      respond(res, 400, { error: "mosaic studio: missing ?tool=<name> query parameter" });
      return;
    }
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      let manifest: unknown;
      try {
        manifest = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch (err) {
        respond(res, 400, { error: `mosaic studio: request body is not JSON: ${String(err)}` });
        return;
      }
      try {
        const path = await writeManifest(toolsRoot, toolName, manifest);
        respond(res, 200, { path });
      } catch (err) {
        if (err instanceof ManifestWriteError) {
          respond(res, err.status, { error: err.message });
          return;
        }
        throw err;
      }
    })().catch((err) => {
      // Fail fast, but a crashed handler must still answer the client.
      respond(res, 500, { error: `mosaic studio: writing the manifest failed: ${String(err)}` });
    });
  });
}

export function toolsRootPlugin(toolsRoots: readonly string[]) {
  if (toolsRoots.length === 0) {
    throw new Error("mosaic studio: no Tools root to serve");
  }
  // The opened root is first; it is the only one watched (docs/studio.md §1).
  const primaryRoot = toolsRoots[0];
  const discoveryIds = new Set(toolsRoots.map((root) => join(root, DISCOVERY_MODULE)));
  const primaryDiscoveryId = join(primaryRoot, DISCOVERY_MODULE);

  const rootGlobModule = `export const modules = import.meta.glob("./*/tool.ts");\n`;

  // The opened root's discovery module doubles as the combiner: it inlines
  // its own glob and re-exports the other roots' modules, so the client's
  // one cache-busted re-import rediscovers every registered root.
  const otherRoots = toolsRoots.slice(1);
  const combinerModule = [
    ...otherRoots.map(
      (root, i) => `import { modules as modules${i} } from ${JSON.stringify(join(root, DISCOVERY_MODULE))};`,
    ),
    `export const toolsRoot = ${JSON.stringify(primaryRoot)};`,
    `export const groups = [`,
    `  { root: ${JSON.stringify(primaryRoot)}, modules: import.meta.glob("./*/tool.ts") },`,
    ...otherRoots.map((root, i) => `  { root: ${JSON.stringify(root)}, modules: modules${i} },`),
    `];\n`,
  ].join("\n");

  return {
    name: "mosaic:tools-root",
    resolveId(id: string) {
      if (id === VIRTUAL_TOOLS) return primaryDiscoveryId;
      if (discoveryIds.has(id)) return id;
      return null;
    },
    load(id: string) {
      if (id === primaryDiscoveryId) return combinerModule;
      if (discoveryIds.has(id)) return rootGlobModule;
      return null;
    },
    async configureServer(dev: ViteDevServer) {
      mountManifestRoute(dev, primaryRoot);
      // Only the opened root is watched; Tools in other roots load at
      // startup and refresh on the next `studio` run.
      await dev.watcher.add(primaryRoot);
      const rediscover = () => {
        const mod = dev.moduleGraph.getModuleById(primaryDiscoveryId);
        if (mod) void dev.moduleGraph.invalidateModule(mod);
        dev.ws.send("mosaic:tools-changed", { root: primaryRoot });
      };
      dev.watcher.on("add", (file) => {
        if (isToolEntry(file, primaryRoot)) rediscover();
      });
      dev.watcher.on("unlink", (file) => {
        if (isToolEntry(file, primaryRoot)) rediscover();
      });
    },
    handleHotUpdate(ctx: { file: string; server: ViteDevServer }) {
      if (!isUnder(ctx.file, primaryRoot)) return;
      // The app owns reload semantics (?t= re-import → re-validate →
      // re-render, keeping Control values alive); returning [] suppresses
      // Vite's default full page reload for everything under the root.
      ctx.server.ws.send("mosaic:tool-changed", { file: ctx.file });
      return [];
    },
  };
}
