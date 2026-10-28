import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "mosaic/tool": new URL("./src/tool.ts", import.meta.url).pathname,
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
  },
});
