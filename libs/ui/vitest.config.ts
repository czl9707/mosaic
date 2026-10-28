import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "mosaic/tool": fileURLToPath(new URL("../contract/src/tool.ts", import.meta.url)),
    },
  },
  test: {
    include: ["test/**/*.test.tsx"],
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
  },
});
