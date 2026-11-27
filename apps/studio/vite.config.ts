import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const appRoot = fileURLToPath(new URL(".", import.meta.url));

// The shared UI kit is unpackaged; the alias resolves it from source.
// Tools are bundled from src/tools.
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
    },
  },
});
