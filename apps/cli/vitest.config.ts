import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit-test config: node tests run bare; DOM tests (.tsx) get jsdom and the
// browser globals jsdom lacks. Deliberately separate from vite.config.ts —
// that one serves dev/build (the tools-root plugin, the fs allow-list).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../../libs/ui/src", import.meta.url)),
      "blocks/tool": fileURLToPath(new URL("../../libs/contract/src/tool.ts", import.meta.url)),
      "blocks/tool-registry": fileURLToPath(new URL("../../libs/contract/src/tool-registry.ts", import.meta.url)),
      "blocks/validate": fileURLToPath(new URL("../../libs/contract/src/validate.ts", import.meta.url)),
      "blocks/tool-loading": fileURLToPath(new URL("../../libs/contract/src/tool-loading.ts", import.meta.url)),
    },
  },
  test: {
    // DOM tests opt in per file with a `@vitest-environment jsdom` docblock
    // (Vitest 3 has no environmentMatchGlobs); setup guards on `window`.
    setupFiles: ["./test/setup.ts"],
  },
});
