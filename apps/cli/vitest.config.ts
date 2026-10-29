import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit-test config: node tests run bare; DOM tests (.tsx) get jsdom and the
// browser globals jsdom lacks. Deliberately separate from vite.config.ts —
// that one serves dev/build (the tools-root plugin, the fs allow-list).
export default defineConfig({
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
  test: {
    // DOM tests opt in per file with a `@vitest-environment jsdom` docblock
    // (Vitest 3 has no environmentMatchGlobs); setup guards on `window`.
    setupFiles: ["./test/setup.ts"],
  },
});
