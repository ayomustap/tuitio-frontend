function parseTokenDecimals(raw: string | undefined, fallback = 7): number {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return fallback;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new RangeError(
      `Invalid NEXT_PUBLIC_TOKEN_DECIMALS "${raw}": expected a non-negative integer`,
    );
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed > 38) {
    throw new RangeError(
      `Invalid NEXT_PUBLIC_TOKEN_DECIMALS "${raw}": value out of supported decimal range`,
    );
  }
  return parsed;
}

export type AppEnv = "development" | "staging" | "production" | "test";

/** Required variables and a human-readable description for error messages. */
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
} as const;

const URL_ENV_VARS = new Set([
  "API_URL",
  "NEXT_PUBLIC_API_URL",
  "NEXT_PUBLIC_RPC_URL",
  "NEXT_PUBLIC_EXPLORER_TX_BASE",
]);

export class EnvValidationError extends Error {
  readonly errors: string[];
  constructor(errors: string[], appEnv: string) {
    super(
      [
        `Invalid environment configuration for "${appEnv}" (${errors.length} problem${errors.length === 1 ? "" : "s"}):`,
        ...errors.map((error) => `  - ${error}`),
      ].join("\n"),
    );
    this.name = "EnvValidationError";
    this.errors = errors;
  }
}

/**
 * Validate the required environment variables and their formats. Returns every
 * problem at once so a build fails with one actionable list instead of one
 * missing variable at a time (#148).
 */
export function validateEnv(
  source: Record<string, string | undefined> = process.env,
): string[] {
  const errors: string[] = [];
  for (const [key, description] of Object.entries(REQUIRED_ENV_VARS)) {
    const value = source[key];
    if (value === undefined || value.trim() === "") {
      errors.push(
        `Missing required environment variable ${key} (${description}). Add it to .env.local, .env.staging, or .env.production, or set it in your deployment environment.`,
      );
      continue;
    }
    if (URL_ENV_VARS.has(key)) {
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

/** Fail fast when the environment is incomplete or malformed. */
export function assertValidEnv(
  source: Record<string, string | undefined> = process.env,
  appEnv: string = resolveAppEnv(source),
): void {
  const errors = validateEnv(source);
  if (errors.length > 0) {
    throw new EnvValidationError(errors, appEnv);
  }
}

/** Determine the active env name from APP_ENV, Vercel, or NODE_ENV. */
export function resolveAppEnv(
  source: Record<string, string | undefined> = process.env,
): AppEnv {
  const explicit = source.APP_ENV?.trim().toLowerCase();
  if (
    explicit === "development" ||
    explicit === "staging" ||
    explicit === "production" ||
    explicit === "test"
  ) {
    return explicit;
  }
  if (source.VERCEL_ENV === "preview") return "staging";
  if (source.VERCEL_ENV === "production") return "production";
  if (source.NODE_ENV === "production") return "production";
  if (source.NODE_ENV === "test") return "test";
  return "development";
}

// Centralised runtime environment for client and server components.
// Empty strings (e.g. bare `KEY=` entries in .env or blank dashboard vars)
// fall through to defaults via `||` since none of these settings have a valid
// empty-string representation.
// Build-time strict validation lives in assertValidEnv/next.config.ts (#148);
// runtime keeps defaults so local dev and unit tests work without an env file.
export const env = {
  appEnv: resolveAppEnv(),
  apiUrl: process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8080",
  rpcUrl:
    process.env.NEXT_PUBLIC_RPC_URL?.trim() ||
    "https://soroban-testnet.stellar.org",
  networkPassphrase:
    process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE?.trim() ||
    "Test SDF Network ; September 2015",
  registryContract:
    process.env.NEXT_PUBLIC_REGISTRY_CONTRACT?.trim() ||
    "CCTZVSPMIYEA4X2Z6UP5IPIO2HBIZWHLV37OUDBV32YUCP64JNIPBCPO",
  escrowContract:
    process.env.NEXT_PUBLIC_ESCROW_CONTRACT?.trim() ||
    "CDPGTHO2O7LTURTJF7L7ZZZTZCXPNABAPGVRDMBYIJ737R6O3DOPWJ34",
  tokenContract:
    process.env.NEXT_PUBLIC_TOKEN_CONTRACT?.trim() ||
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  tokenSymbol: process.env.NEXT_PUBLIC_TOKEN_SYMBOL?.trim() || "XLM",
  tokenDecimals: parseTokenDecimals(process.env.NEXT_PUBLIC_TOKEN_DECIMALS),
  // Base URL for linking a transaction hash to a block explorer. Configurable
  // because explorers change their routes and a dead link is worse than none.
  explorerTxBase:
    process.env.NEXT_PUBLIC_EXPLORER_TX_BASE?.trim() ||
    "https://stellar.expert/explorer/testnet/tx",
  // Sentry error tracking. Empty DSN disables reporting; source-map upload is
  // controlled by SENTRY_AUTH_TOKEN in next.config.ts.
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || "",
  sentryEnvironment:
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT?.trim() ||
    process.env.SENTRY_ENVIRONMENT?.trim() ||
    "",
  sentryTracesSampleRate:
    process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE?.trim() || "",
  // Privacy-respecting analytics (Plausible Events API). Empty domain disables.
  analyticsDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN?.trim() || "",
  analyticsHost:
    process.env.NEXT_PUBLIC_PLAUSIBLE_HOST?.trim() || "https://plausible.io",
  // Feature flags: static env list and optional runtime JSON endpoint.
  featureFlags: process.env.NEXT_PUBLIC_FEATURE_FLAGS?.trim() || "",
  featureFlagsUrl: process.env.NEXT_PUBLIC_FEATURE_FLAGS_URL?.trim() || "",
} as const;

export type Env = typeof env;

/// Block-explorer URL for a transaction hash. The hash is percent-encoded so
/// an API-sourced value cannot inject path or query syntax into the link.
export function explorerTxUrl(hash: string): string {
  return `${env.explorerTxBase}/${encodeURIComponent(hash)}`;
}
