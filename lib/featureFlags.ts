// Lightweight feature flag system for progressive rollouts and quick rollback.
//
// Flags come from two sources, merged with remote taking precedence:
//  1. NEXT_PUBLIC_FEATURE_FLAGS — comma-separated `name`, `name=on|off`, or
//     `name=50` (percent rollout). Good default for local development and CI.
//  2. NEXT_PUBLIC_FEATURE_FLAGS_URL — a JSON document `{ "flags": { ... } }`
//     (or a bare flag map) fetched at runtime and cached in localStorage for a
//     short TTL, so a flag can be rolled back without a redeploy.
//
// Assignment is deterministic per anonymous browser id, so a visitor keeps the
// same cohort across reloads and no personal data is stored.

import { env } from "./env";
import { getAnonymousId } from "./anonymousId";

export interface FeatureFlagRule {
  enabled?: boolean;
  rolloutPercent?: number;
  variants?: Record<string, number>;
}

export type FeatureFlagValue = boolean | number | FeatureFlagRule;
export type FeatureFlagMap = Record<string, FeatureFlagValue>;

/** Canonical flag names used by the app. */
export const FEATURE_FLAGS = {
  grantCreationExperiment: "experiment_grant_creation_flow",
} as const;

const REMOTE_CACHE_KEY = "tuitio:feature-flags";
const REMOTE_TTL_MS = 5 * 60 * 1000;

let remoteFlags: FeatureFlagMap | null = null;
let remoteFetchedAt = 0;
const listeners = new Set<() => void>();

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function normalizeFlag(value: unknown): FeatureFlagRule {
  if (typeof value === "boolean") return { enabled: value };
  if (typeof value === "number") {
    const rollout = clampPercent(value);
    return { enabled: rollout > 0, rolloutPercent: rollout };
  }
  if (value && typeof value === "object") {
    const raw = value as Record<string, unknown>;
    const rule: FeatureFlagRule = {};
    if (typeof raw.enabled === "boolean") rule.enabled = raw.enabled;
    const rollout =
      typeof raw.rolloutPercent === "number"
        ? raw.rolloutPercent
        : typeof raw.rollout === "number"
          ? raw.rollout
          : undefined;
    if (rollout !== undefined) rule.rolloutPercent = clampPercent(rollout);
    if (raw.variants && typeof raw.variants === "object") {
      const variants: Record<string, number> = {};
      for (const [name, weight] of Object.entries(raw.variants as Record<string, unknown>)) {
        if (typeof weight === "number" && Number.isFinite(weight) && weight > 0) {
          variants[name] = weight;
        }
      }
      if (Object.keys(variants).length > 0) rule.variants = variants;
    }
    return rule;
  }
  return { enabled: false };
}

/** Parse the comma-separated NEXT_PUBLIC_FEATURE_FLAGS value. */
export function parseFeatureFlags(raw: string | undefined): FeatureFlagMap {
  const map: FeatureFlagMap = {};
  if (!raw) return map;
  for (const part of raw.split(",")) {
    const entry = part.trim();
    if (!entry) continue;
    const eq = entry.indexOf("=");
    const name = (eq === -1 ? entry : entry.slice(0, eq)).trim();
    if (!name) continue;
    if (eq === -1) {
      map[name] = true;
      continue;
    }
    const rawValue = entry.slice(eq + 1).trim();
    const lower = rawValue.toLowerCase();
    if (lower === "on" || lower === "true" || lower === "1" || lower === "enabled") {
      map[name] = true;
    } else if (lower === "off" || lower === "false" || lower === "0" || lower === "disabled") {
      map[name] = false;
    } else if (/^\d+(?:\.\d+)?$/.test(rawValue)) {
      const rollout = clampPercent(Number(rawValue));
      map[name] = { enabled: rollout > 0, rolloutPercent: rollout };
    } else if (rawValue.startsWith("{")) {
      try {
        map[name] = normalizeFlag(JSON.parse(rawValue));
      } catch {
        // Ignore malformed entries rather than break the app.
      }
    }
  }
  return map;
}

function normalizeRemotePayload(body: unknown): FeatureFlagMap {
  const source =
    body && typeof body === "object" && "flags" in body
      ? (body as { flags: unknown }).flags
      : body;
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  return source as FeatureFlagMap;
}

/** FNV-1a hash, stable across sessions and runtimes. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic 0–99 bucket for a string. */
export function bucketOf(input: string): number {
  return hashString(input) % 100;
}

function envFlagMap(): FeatureFlagMap {
  return parseFeatureFlags(env.featureFlags);
}

/** Effective flag map (remote overrides env). */
export function getFeatureFlagMap(): FeatureFlagMap {
  return { ...envFlagMap(), ...(remoteFlags ?? {}) };
}

/** Normalized rule for one flag. Unknown flags default to disabled. */
export function getFeatureFlagRule(flag: string): FeatureFlagRule {
  const map = getFeatureFlagMap();
  if (!(flag in map)) return { enabled: false };
  return normalizeFlag(map[flag]);
}

/** True when the flag is enabled for this user/rollout bucket. */
export function isFeatureEnabled(flag: string, userId?: string): boolean {
  const rule = getFeatureFlagRule(flag);
  if (rule.enabled === false) return false;
  const percent = rule.rolloutPercent;
  if (percent === undefined || percent >= 100) return true;
  if (percent <= 0) return false;
  const id = userId ?? getAnonymousId();
  return bucketOf(`${flag}:${id}`) < percent;
}

/**
 * Deterministically assign a variant for a flag. Returns null when the flag is
 * disabled for this user. Flag-level variant weights (if any) override the
 * experiment definition's equal weights.
 */
export function getFlagVariant(
  flag: string,
  variantIds: string[],
  userId?: string,
): string | null {
  if (variantIds.length === 0) return null;
  if (!isFeatureEnabled(flag, userId)) return null;
  const id = userId ?? getAnonymousId();
  const rule = getFeatureFlagRule(flag);
  const configured = rule.variants;
  const weights = variantIds.map((variant) => {
    const weight = configured?.[variant];
    return typeof weight === "number" && weight > 0 ? weight : 1;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = hashString(`${flag}:variant:${id}`) % total;
  for (let i = 0; i < variantIds.length; i++) {
    if (roll < weights[i]) return variantIds[i];
    roll -= weights[i];
  }
  return variantIds[variantIds.length - 1];
}

/** Subscribe to flag changes (remote load or test reset). */
export function subscribeFeatureFlags(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyFeatureFlags(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // One bad subscriber must not block the rest.
    }
  }
}

function readCachedRemote(): { flags: FeatureFlagMap; fetchedAt: number } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REMOTE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { flags?: unknown; fetchedAt?: unknown };
    if (!parsed.flags || typeof parsed.fetchedAt !== "number") return null;
    return {
      flags: normalizeRemotePayload(parsed.flags),
      fetchedAt: parsed.fetchedAt,
    };
  } catch {
    return null;
  }
}

function writeCachedRemote(flags: FeatureFlagMap, fetchedAt: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      REMOTE_CACHE_KEY,
      JSON.stringify({ flags, fetchedAt }),
    );
  } catch {
    // Storage may be unavailable (private mode); flags still live in memory.
  }
}

/**
 * Load runtime flags from NEXT_PUBLIC_FEATURE_FLAGS_URL (or an explicit URL).
 * Uses a 5-minute localStorage cache; network failures keep the current flags,
 * so a broken flag service never breaks the app.
 */
export async function loadFeatureFlags(options?: {
  force?: boolean;
  url?: string;
  now?: number;
}): Promise<FeatureFlagMap> {
  const url = options?.url ?? env.featureFlagsUrl;
  const now = options?.now ?? Date.now();
  if (!url || typeof window === "undefined") return getFeatureFlagMap();

  if (!options?.force) {
    if (remoteFlags && now - remoteFetchedAt < REMOTE_TTL_MS) {
      return getFeatureFlagMap();
    }
    const cached = readCachedRemote();
    if (cached && now - cached.fetchedAt < REMOTE_TTL_MS) {
      remoteFlags = cached.flags;
      remoteFetchedAt = cached.fetchedAt;
      notifyFeatureFlags();
      return getFeatureFlagMap();
    }
  }

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return getFeatureFlagMap();
    const body: unknown = await res.json();
    const flags = normalizeRemotePayload(body);
    remoteFlags = flags;
    remoteFetchedAt = now;
    writeCachedRemote(flags, now);
    notifyFeatureFlags();
  } catch {
    // Keep env flags / previous remote flags on failure.
  }
  return getFeatureFlagMap();
}

/** Clear module state between tests. */
export function resetFeatureFlags(): void {
  remoteFlags = null;
  remoteFetchedAt = 0;
  listeners.clear();
}
