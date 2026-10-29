import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VIRTUAL_TOOLS, toolsRootPlugin } from "./src/plugins/tools-root-plugin.ts";

const appRoot = fileURLToPath(new URL(".", import.meta.url));
const rawRoots = process.env.MOSAIC_STUDIO_ROOTS;
if (rawRoots === undefined) {
  throw new Error(
    "mosaic studio: set MOSAIC_STUDIO_ROOTS to the JSON array of Tools roots (the `studio` launcher sets it)",
  );
}
const toolsRoots = JSON.parse(rawRoots) as string[];

// The shared page and Contract are unpackaged; alias resolves them from
// source (docs/studio.md §3).
export default defineConfig({
  plugins: [react(), tailwindcss(), toolsRootPlugin(toolsRoots)],
  server: {
    // The monorepo root is allowed so packages hoisted under node_modules
    // (.pnpm store: fonts, editor deps) serve through /@fs.
    fs: { allow: [appRoot, ...toolsRoots, fileURLToPath(new URL("../..", import.meta.url))] },
  },
  // The dependency scanner cannot resolve the virtual discovery module;
  // it is app source served by the plugin, never a dependency to prebundle.
  optimizeDeps: { exclude: [VIRTUAL_TOOLS] },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../../libs/ui/src", import.meta.url)),
      "mosaic/tool": fileURLToPath(new URL("../../libs/contract/src/tool.ts", import.meta.url)),
      "mosaic/validate": fileURLToPath(new URL("../../libs/contract/src/validate.ts", import.meta.url)),
      "mosaic/tool-loading": fileURLToPath(new URL("../../libs/contract/src/tool-loading.ts", import.meta.url)),
      "mosaic/manifest-schema": fileURLToPath(new URL("../../libs/contract/src/manifest-schema.ts", import.meta.url)),
      "mosaic/manifest-edit": fileURLToPath(new URL("../../libs/contract/src/manifest-edit.ts", import.meta.url)),
      "mosaic/values-schema": fileURLToPath(new URL("../../libs/contract/src/values-schema.ts", import.meta.url)),
    },
  },
});
