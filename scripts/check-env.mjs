#!/usr/bin/env node
// Standalone environment check (#148). `next build` also validates via
// next.config.ts; this script can be run on its own in CI or locally:
//   pnpm check-env
import { assertValidEnv, loadEnvFiles, resolveAppEnv } from "./env.mjs";

const appEnv = resolveAppEnv();
const loaded = loadEnvFiles({ appEnv });

try {
  assertValidEnv(process.env, appEnv);
  console.log(
    `Environment "${appEnv}" is valid` +
      (loaded.length > 0 ? ` (loaded ${loaded.join(", ")})` : " (from process environment)") +
      ".",
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
