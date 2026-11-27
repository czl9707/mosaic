import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit-test config: node tests run bare; DOM tests (.tsx) get jsdom and the
// browser globals jsdom lacks. Deliberately separate from vite.config.ts —
// that one serves dev/build (the react/tailwind plugins, the fs allow-list).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../../libs/ui/src", import.meta.url)),
    },
  },
  test: {
    // DOM tests opt in per file with a `@vitest-environment jsdom` docblock
    // (Vitest 3 has no environmentMatchGlobs); setup guards on `window`.
    setupFiles: ["./test/setup.ts"],
  },
});
