import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirrors the "@/*" path in tsconfig.json.
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  // Component tests opt into a DOM with `// @vitest-environment jsdom`.
  esbuild: { jsx: "automatic" },
});
