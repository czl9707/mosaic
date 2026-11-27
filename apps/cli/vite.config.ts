import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const appRoot = fileURLToPath(new URL(".", import.meta.url));

// The shared page and Contract are unpackaged; alias resolves them from
// source (docs/studio.md §3). Tools are bundled from src/tools — the
// external-roots discovery plugin is retired with the loader.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The monorepo root is allowed so packages hoisted under node_modules
    // (.pnpm store: fonts, editor deps) serve through /@fs.
    fs: { allow: [appRoot, fileURLToPath(new URL("../..", import.meta.url))] },
  },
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
