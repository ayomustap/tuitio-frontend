import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  env,
  explorerTxUrl,
  validateEnv,
  assertValidEnv,
  EnvValidationError,
  REQUIRED_ENV_VARS,
} from "./env";

describe(".env.example", () => {
  const template = readFileSync(resolve(process.cwd(), ".env.example"), "utf8");

  it("documents every environment variable the app reads", () => {
    const required = [
      "API_URL",
      "NEXT_PUBLIC_API_URL",
      "API_TIMEOUT_MS",
      "NEXT_PUBLIC_API_RETRIES",
      "NEXT_PUBLIC_API_RETRY_BASE_MS",
      "NEXT_PUBLIC_RPC_URL",
      "NEXT_PUBLIC_NETWORK_PASSPHRASE",
      "NEXT_PUBLIC_REGISTRY_CONTRACT",
      "NEXT_PUBLIC_ESCROW_CONTRACT",
      "NEXT_PUBLIC_TOKEN_CONTRACT",
      "NEXT_PUBLIC_TOKEN_SYMBOL",
      "NEXT_PUBLIC_TOKEN_DECIMALS",
      "NEXT_PUBLIC_EXPLORER_TX_BASE",
    ];
    for (const name of required) {
      expect(template).toMatch(new RegExp(`^${name}=.+$`, "m"));
    }
  });

  it("describes each variable in a comment", () => {
    const lines = template.split("\n");
    for (const line of lines) {
      if (!/^[A-Z0-9_]+=/.test(line)) continue;
      const name = line.slice(0, line.indexOf("="));
      let i = lines.indexOf(line) - 1;
      const comments: string[] = [];
      while (i >= 0 && lines[i].startsWith("#")) {
        comments.unshift(lines[i]);
        i--;
      }
      expect(comments.length, `variable ${name} lacks a description`).toBeGreaterThan(0);
    }
  });
});

const ALL_STRING_KEYS: Array<{
  envVar: string;
  prop: keyof typeof env;
  defaultValue: string;
  sampleValue: string;
}> = [
  {
    envVar: "NEXT_PUBLIC_API_URL",
    prop: "apiUrl",
    defaultValue: "http://localhost:8080",
    sampleValue: "https://api.tuitio.example",
  },
  {
    envVar: "NEXT_PUBLIC_RPC_URL",
    prop: "rpcUrl",
    defaultValue: "https://soroban-testnet.stellar.org",
    sampleValue: "https://rpc.tuitio.example",
  },
  {
    envVar: "NEXT_PUBLIC_NETWORK_PASSPHRASE",
    prop: "networkPassphrase",
    defaultValue: "Test SDF Network ; September 2015",
    sampleValue: "Public Global Stellar Network ; September 2015",
  },
  {
    envVar: "NEXT_PUBLIC_REGISTRY_CONTRACT",
    prop: "registryContract",
    defaultValue: "CCTZVSPMIYEA4X2Z6UP5IPIO2HBIZWHLV37OUDBV32YUCP64JNIPBCPO",
    sampleValue: "CREGISTRYOVERRIDE",
  },
  {
    envVar: "NEXT_PUBLIC_ESCROW_CONTRACT",
    prop: "escrowContract",
    defaultValue: "CDPGTHO2O7LTURTJF7L7ZZZTZCXPNABAPGVRDMBYIJ737R6O3DOPWJ34",
    sampleValue: "CESCROWOVERRIDE",
  },
  {
    envVar: "NEXT_PUBLIC_TOKEN_CONTRACT",
    prop: "tokenContract",
    defaultValue: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    sampleValue: "CTOKENOVERRIDE",
  },
  {
    envVar: "NEXT_PUBLIC_TOKEN_SYMBOL",
    prop: "tokenSymbol",
    defaultValue: "XLM",
    sampleValue: "USDC",
  },
  {
    envVar: "NEXT_PUBLIC_EXPLORER_TX_BASE",
    prop: "explorerTxBase",
    defaultValue: "https://stellar.expert/explorer/testnet/tx",
    sampleValue: "https://stellar.expert/explorer/public/tx",
  },
  {
    envVar: "NEXT_PUBLIC_SENTRY_DSN",
    prop: "sentryDsn",
    defaultValue: "",
    sampleValue: "https://key@sentry.example/1",
  },
  {
    envVar: "NEXT_PUBLIC_SENTRY_ENVIRONMENT",
    prop: "sentryEnvironment",
    defaultValue: "",
    sampleValue: "production",
  },
  {
    envVar: "NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE",
    prop: "sentryTracesSampleRate",
    defaultValue: "",
    sampleValue: "0.25",
  },
  {
    envVar: "NEXT_PUBLIC_PLAUSIBLE_DOMAIN",
    prop: "analyticsDomain",
    defaultValue: "",
    sampleValue: "tuitio.example",
  },
  {
    envVar: "NEXT_PUBLIC_PLAUSIBLE_HOST",
    prop: "analyticsHost",
    defaultValue: "https://plausible.io",
    sampleValue: "https://analytics.tuitio.example",
  },
  {
    envVar: "NEXT_PUBLIC_FEATURE_FLAGS",
    prop: "featureFlags",
    defaultValue: "",
    sampleValue: "new_admin=on,rollout=50",
  },
  {
    envVar: "NEXT_PUBLIC_FEATURE_FLAGS_URL",
    prop: "featureFlagsUrl",
    defaultValue: "",
    sampleValue: "https://config.tuitio.example/flags.json",
  },
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("explorerTxUrl", () => {
  it("joins the configured explorer base to a transaction hash", () => {
    expect(explorerTxUrl("abc123")).toBe(`${env.explorerTxBase}/abc123`);
  });

  it("points at a testnet explorer by default", () => {
    expect(explorerTxUrl("abc123")).toBe(
      "https://stellar.expert/explorer/testnet/tx/abc123",
    );
  });
});

describe("defaults", () => {
  it("defaults to the deployed v0.2.0 testnet contracts when variables are unset", async () => {
    for (const { envVar } of ALL_STRING_KEYS) {
      vi.stubEnv(envVar, undefined);
    }
    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", undefined);
    vi.resetModules();

    const fresh = await import("./env");
    for (const { prop, defaultValue } of ALL_STRING_KEYS) {
      expect(fresh.env[prop]).toBe(defaultValue);
    }
    expect(fresh.env.tokenDecimals).toBe(7);
  });

  it("treats empty-string env variables as unset across every setting", async () => {
    for (const { envVar } of ALL_STRING_KEYS) {
      vi.stubEnv(envVar, "");
    }
    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", "");
    vi.resetModules();

    const fresh = await import("./env");
    for (const { prop, defaultValue } of ALL_STRING_KEYS) {
      expect(fresh.env[prop]).toBe(defaultValue);
    }
    expect(fresh.env.tokenDecimals).toBe(7);
  });

  it("defaults to the testnet network passphrase, not public", () => {
    expect(env.networkPassphrase).toBe("Test SDF Network ; September 2015");
  });

  it("defaults token decimals to 7, matching Stellar's stroop scale", () => {
    expect(env.tokenDecimals).toBe(7);
    expect(typeof env.tokenDecimals).toBe("number");
  });
});

describe("overrides", () => {
  it("reads configured non-empty values for every setting at module load", async () => {
    for (const { envVar, sampleValue } of ALL_STRING_KEYS) {
      vi.stubEnv(envVar, sampleValue);
    }
    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", "6");
    vi.resetModules();

    const fresh = await import("./env");
    for (const { prop, sampleValue } of ALL_STRING_KEYS) {
      expect(fresh.env[prop]).toBe(sampleValue);
    }
    expect(fresh.env.tokenDecimals).toBe(6);
  });

  it("accepts 0 decimals as a valid integer rather than falling back to 7", async () => {
    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", "0");
    vi.resetModules();

    const fresh = await import("./env");
    expect(fresh.env.tokenDecimals).toBe(0);
  });

  it("rejects non-numeric or negative tokenDecimals values at module load", async () => {
    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", "seven");
    vi.resetModules();
    await expect(import("./env")).rejects.toThrow(/Invalid NEXT_PUBLIC_TOKEN_DECIMALS/);

    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", "-2");
    vi.resetModules();
    await expect(import("./env")).rejects.toThrow(/Invalid NEXT_PUBLIC_TOKEN_DECIMALS/);

    vi.stubEnv("NEXT_PUBLIC_TOKEN_DECIMALS", "3.5");
    vi.resetModules();
    await expect(import("./env")).rejects.toThrow(/Invalid NEXT_PUBLIC_TOKEN_DECIMALS/);
  });
});

function validEnv(): Record<string, string> {
  return {
    API_URL: "http://localhost:8080",
    NEXT_PUBLIC_API_URL: "http://localhost:8080",
    NEXT_PUBLIC_RPC_URL: "https://soroban-testnet.stellar.org",
    NEXT_PUBLIC_NETWORK_PASSPHRASE: "Test SDF Network ; September 2015",
    NEXT_PUBLIC_REGISTRY_CONTRACT: "CREG",
    NEXT_PUBLIC_ESCROW_CONTRACT: "CESC",
    NEXT_PUBLIC_TOKEN_CONTRACT: "CTOK",
    NEXT_PUBLIC_TOKEN_SYMBOL: "XLM",
    NEXT_PUBLIC_TOKEN_DECIMALS: "7",
    NEXT_PUBLIC_EXPLORER_TX_BASE: "https://stellar.expert/explorer/testnet/tx",
  };
}

describe("build-time validation", () => {
  it("accepts a complete environment", () => {
    expect(validateEnv(validEnv())).toEqual([]);
    expect(() => assertValidEnv(validEnv())).not.toThrow();
  });

  it("reports every missing required variable in one error", () => {
    const incomplete = validEnv();
    delete incomplete.API_URL;
    incomplete.NEXT_PUBLIC_RPC_URL = "";
    const errors = validateEnv(incomplete);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain("API_URL");
    expect(errors[1]).toContain("NEXT_PUBLIC_RPC_URL");
    expect(() => assertValidEnv(incomplete, "production")).toThrow(EnvValidationError);
  });

  it("rejects malformed URLs and token decimals", () => {
    const invalid = validEnv();
    invalid.NEXT_PUBLIC_API_URL = "not-a-url";
    invalid.NEXT_PUBLIC_TOKEN_DECIMALS = "39";
    const errors = validateEnv(invalid);
    expect(errors).toHaveLength(2);
    expect(errors.join("\n")).toContain("NEXT_PUBLIC_API_URL");
    expect(errors.join("\n")).toContain("NEXT_PUBLIC_TOKEN_DECIMALS");
  });

  it("lists all required variables", () => {
    expect(Object.keys(REQUIRED_ENV_VARS)).toContain("NEXT_PUBLIC_ESCROW_CONTRACT");
  });
});
