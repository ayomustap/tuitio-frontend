import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Vitest covers unit/snapshot tests; Playwright e2e specs run separately
    // via `pnpm test:memory`.
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    env: { TZ: "UTC", LANG: "en_US.UTF-8" },
  },
});
