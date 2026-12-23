"use client";

// Small client query cache used to warm likely next pages on hover/focus and
// to persist grant details for offline viewing. Pure and dependency-free so it
// can be covered by unit tests without a React tree or a real network.

import { api, type Grant, type Institution, type Term } from "./api";
import { cacheGrantDetail } from "./offlineCache";

export const DEFAULT_PREFETCH_TTL_MS = 30_000;

export interface GrantDetailData {
  grant: Grant;
  terms: Term[];
  institution: Institution | null;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

export function grantDetailKey(grantId: number): string {
  return `grant-detail:${grantId}`;
}

/** Returns a cached value while its TTL is still valid. */
export function getPrefetched<T>(
  key: string,
  now: number = Date.now(),
): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function setPrefetched<T>(
  key: string,
  value: T,
  ttlMs: number = DEFAULT_PREFETCH_TTL_MS,
  now: number = Date.now(),
): void {
  cache.set(key, { value, expiresAt: now + ttlMs });
}

/** Deduplicates concurrent prefetches and caches the resolved value. */
export async function prefetchQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number = DEFAULT_PREFETCH_TTL_MS,
): Promise<T> {
  const cached = getPrefetched<T>(key);
  if (cached !== undefined) return cached;

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const request = fetcher()
    .then((value) => {
      setPrefetched(key, value, ttlMs);
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, request);
  return request;
}

/**
 * Prefetches everything the grant detail page needs: the grant, its terms and
 * its institution. Also records the detail in the offline cache, so hovering a
 * grant row before going offline still leaves that grant viewable later.
 */
export function prefetchGrantDetail(
  grantId: number,
  client: Pick<typeof api, "grant" | "terms" | "institution"> = api,
): Promise<GrantDetailData> {
  return prefetchQuery(grantDetailKey(grantId), async () => {
    const grant = await client.grant(grantId);
    const [terms, institution] = await Promise.all([
      client.terms(grantId).catch(() => [] as Term[]),
      client.institution(grant.institution).catch(() => null),
    ]);
    const detail: GrantDetailData = { grant, terms, institution };
    cacheGrantDetail(detail);
    return detail;
  });
}

/**
 * Ask the active service worker to cache the rendered route ahead of a click.
 * Harmless when no service worker is controlling the page.
 */
export function prefetchRoute(href: string): void {
  try {
    if (typeof navigator === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    const message = { type: "PREFETCH_ROUTE", url: href };
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage(message);
      return;
    }
    void navigator.serviceWorker.ready
      .then((registration) => registration.active?.postMessage(message))
      .catch(() => {});
  } catch {
    // Best-effort warm-up.
  }
}

/** Clears the in-memory query cache (intended for tests). */
export function clearPrefetchCache(): void {
  cache.clear();
  inFlight.clear();
}
