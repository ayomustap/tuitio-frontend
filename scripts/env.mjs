// Shared environment loading and validation for build-time scripts and
// next.config.ts (#148). Kept dependency-free so it runs in any Node version
// used by CI and Vercel.
//
// File precedence (low to high) matches Next.js:
//   .env  ->  .env.<env>  ->  .env.local  ->  .env.<env>.local
// Values already present in the real process environment always win, even when
// they are set to an empty string, so a missing deployment secret fails loudly
// instead of silently falling back to a committed file.

import fs from "node:fs";
import path from "node:path";

/** Required variables, with a short description used in error messages. */
export const REQUIRED_ENV_VARS = {
  API_URL: "Base URL of the tuitio-backend REST API for server-side fetches",
  NEXT_PUBLIC_API_URL: "Public base URL of the tuitio-backend REST API",
  NEXT_PUBLIC_RPC_URL: "Soroban RPC endpoint",
  NEXT_PUBLIC_NETWORK_PASSPHRASE: "Stellar network passphrase",
  NEXT_PUBLIC_REGISTRY_CONTRACT: "Deployed registry contract address",
  NEXT_PUBLIC_ESCROW_CONTRACT: "Deployed escrow contract address",
  NEXT_PUBLIC_TOKEN_CONTRACT: "Tuition token contract address",
  NEXT_PUBLIC_TOKEN_SYMBOL: "Tuition token symbol",
  NEXT_PUBLIC_TOKEN_DECIMALS: "Tuition token decimal places (integer 0-38)",
  NEXT_PUBLIC_EXPLORER_TX_BASE: "Block explorer base URL for transactions",
};

const URL_KEYS = new Set([
  "API_URL",
  "NEXT_PUBLIC_API_URL",
  "NEXT_PUBLIC_RPC_URL",
  "NEXT_PUBLIC_EXPLORER_TX_BASE",
]);

export const SUPPORTED_APP_ENVS = ["development", "staging", "production", "test"];

/** Resolve the active environment from APP_ENV, Vercel, or NODE_ENV. */
export function resolveAppEnv(env = process.env) {
  const explicit = env.APP_ENV?.trim().toLowerCase();
  if (SUPPORTED_APP_ENVS.includes(explicit)) return explicit;
  if (env.VERCEL_ENV === "preview") return "staging";
  if (env.VERCEL_ENV === "production") return "production";
  if (env.NODE_ENV === "production") return "production";
  if (env.NODE_ENV === "test") return "test";
  return "development";
}

/** Parse the simple KEY=VALUE format used by .env files. */
export function parseEnvFile(contents) {
  const parsed = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    let value = rawValue.trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.lastIndexOf(quote) > 0) {
      const end = value.lastIndexOf(quote);
      value = value.slice(1, end);
      if (quote === '"') {
        value = value
          .replace(/\\n/g, "\n")
          .replace(/\\r/g, "\r")
          .replace(/\\t/g, "\t")
          .replace(/\\"/g, '"');
      }
    } else {
      // Strip an unquoted inline comment beginning with whitespace + '#'.
      value = value.replace(/\s+#.*$/, "").trim();
    }
    parsed[key] = value;
  }
  return parsed;
}

/**
 * Load the env files for the active environment into `env` (process.env by
 * default), without overriding values that were already set externally.
 * Returns the files that existed and were read.
 */
export function loadEnvFiles({
  cwd = process.cwd(),
  appEnv = resolveAppEnv(),
  env = process.env,
} = {}) {
  const files =
    appEnv === "test"
      ? [".env"]
      : appEnv === "development"
        ? [".env.example", ".env", ".env.development", ".env.local", ".env.development.local"]
        : [".env", `.env.${appEnv}`, ".env.local", `.env.${appEnv}.local`];
  const hadKey = new Set(
    Object.keys(env).filter((key) => env[key] !== undefined),
  );
  const loaded = [];

  for (const name of files) {
    const filePath = path.join(cwd, name);
    if (!fs.existsSync(filePath)) continue;
    const parsed = parseEnvFile(fs.readFileSync(filePath, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (hadKey.has(key)) continue;
      env[key] = value;
    }
    loaded.push(name);
  }
  return loaded;
}

/** Validate required variables and value formats. Returns a list of errors. */
export function validateEnv(env = process.env) {
  const errors = [];
  for (const [key, description] of Object.entries(REQUIRED_ENV_VARS)) {
    const value = env[key];
    if (value === undefined || value.trim() === "") {
      errors.push(
        `Missing required environment variable ${key} (${description}). Add it to .env.local, .env.staging, or .env.production, or set it in your deployment environment.`,
      );
      continue;
    }
    if (URL_KEYS.has(key)) {
      try {
        const url = new URL(value.trim());
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          throw new Error("unsupported protocol");
        }
      } catch {
        errors.push(
          `Invalid environment variable ${key}="${value}": expected a valid http(s) URL.`,
        );
      }
    }
    if (key === "NEXT_PUBLIC_TOKEN_DECIMALS") {
      const trimmed = value.trim();
      if (!/^\d+$/.test(trimmed) || Number(trimmed) > 38) {
        errors.push(
          `Invalid environment variable ${key}="${value}": expected a non-negative integer between 0 and 38.`,
        );
      }
    }
  }
  return errors;
}

/** Throw one clear, actionable error when any required variable is invalid. */
export function assertValidEnv(env = process.env, appEnv = resolveAppEnv(env)) {
  const errors = validateEnv(env);
  if (errors.length === 0) return;
  throw new Error(
    [
      `Invalid environment configuration for "${appEnv}" (${errors.length} problem${errors.length === 1 ? "" : "s"}):`,
      ...errors.map((error) => `  - ${error}`),
    ].join("\n"),
  );
}
