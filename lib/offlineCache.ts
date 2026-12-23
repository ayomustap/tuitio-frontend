// Client-side cache of grant data the user has already viewed (or prefetched),
// so the app can still show grants read-only when the network is unavailable.
// Backed by localStorage; every access is guarded so server renders and private
// browsing modes (where storage throws) degrade to an empty cache rather than
// crashing a page.

import type { Grant, Institution, Term } from "./api";

export const OFFLINE_CACHE_KEY = "tuitio:offline-cache:v1";
/** Keep the cache bounded so localStorage never grows without limit. */
export const MAX_CACHED_GRANTS = 100;

export interface CachedGrantDetail {
  grant: Grant;
  terms: Term[];
  institution: Institution | null;
  cachedAt: number;
}

export interface CachedRoleGrants {
  rows: Array<{ grant: Grant; terms: Term[] }>;
  cachedAt: number;
}

interface OfflineStore {
  grants: Record<string, CachedGrantDetail>;
  roleGrants: Record<string, CachedRoleGrants>;
}

function emptyStore(): OfflineStore {
  return { grants: {}, roleGrants: {} };
}

function storage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const s = window.localStorage;
    if (!s) return null;
    // Touch the API so a security/quota error surfaces here and is swallowed.
    const probe = "__tuitio_probe__";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function readStore(): OfflineStore {
  const s = storage();
  if (!s) return emptyStore();
  try {
    const raw = s.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return emptyStore();
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as OfflineStore).grants !== "object" ||
      (parsed as OfflineStore).grants === null ||
      typeof (parsed as OfflineStore).roleGrants !== "object" ||
      (parsed as OfflineStore).roleGrants === null
    ) {
      return emptyStore();
    }
    return parsed as OfflineStore;
  } catch {
    return emptyStore();
  }
}

function writeStore(store: OfflineStore): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(OFFLINE_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Quota exceeded or storage disabled — offline viewing is best-effort.
  }
}

function isGrantDetail(value: unknown): value is CachedGrantDetail {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<CachedGrantDetail>;
  return (
    typeof v.grant === "object" &&
    v.grant !== null &&
    typeof v.grant.grant_id === "number" &&
    Array.isArray(v.terms) &&
    typeof v.cachedAt === "number"
  );
}

/** Cache one grant detail (grant + terms + institution) for offline viewing. */
export function cacheGrantDetail(
  detail: Omit<CachedGrantDetail, "cachedAt"> & { cachedAt?: number },
  now: number = Date.now(),
): CachedGrantDetail {
  const record: CachedGrantDetail = {
    grant: detail.grant,
    terms: detail.terms,
    institution: detail.institution ?? null,
    cachedAt: detail.cachedAt ?? now,
  };
  const store = readStore();
  store.grants[String(record.grant.grant_id)] = record;

  const entries = Object.values(store.grants)
    .filter(isGrantDetail)
    .sort((a, b) => b.cachedAt - a.cachedAt);
  if (entries.length > MAX_CACHED_GRANTS) {
    const kept: Record<string, CachedGrantDetail> = {};
    for (const entry of entries.slice(0, MAX_CACHED_GRANTS)) {
      kept[String(entry.grant.grant_id)] = entry;
    }
    store.grants = kept;
  }

  writeStore(store);
  return record;
}

export function getCachedGrantDetail(grantId: number): CachedGrantDetail | null {
  const record = readStore().grants[String(grantId)];
  return isGrantDetail(record) ? record : null;
}

/** All cached grant details, newest first. */
export function listCachedGrants(): CachedGrantDetail[] {
  return Object.values(readStore().grants)
    .filter(isGrantDetail)
    .sort((a, b) => b.cachedAt - a.cachedAt);
}

function roleKey(role: "sponsor" | "institution", address: string): string {
  return `${role}:${address.trim()}`;
}

function isRoleRecord(value: unknown): value is CachedRoleGrants {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<CachedRoleGrants>;
  return Array.isArray(v.rows) && typeof v.cachedAt === "number";
}

/** Cache a wallet's grant list so offline portfolio/institution pages still load. */
export function cacheRoleGrants(
  role: "sponsor" | "institution",
  address: string,
  rows: Array<{ grant: Grant; terms: Term[] }>,
  now: number = Date.now(),
): void {
  if (!address.trim()) return;
  const store = readStore();
  store.roleGrants[roleKey(role, address)] = { rows, cachedAt: now };
  writeStore(store);
}

export function getCachedRoleGrants(
  role: "sponsor" | "institution",
  address: string,
): Array<{ grant: Grant; terms: Term[] }> | null {
  if (!address.trim()) return null;
  const record = readStore().roleGrants[roleKey(role, address)];
  return isRoleRecord(record) ? record.rows : null;
}

/** Removes all cached grant data (used by tests). */
export function clearOfflineCache(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(OFFLINE_CACHE_KEY);
  } catch {
    // Ignore.
  }
}
