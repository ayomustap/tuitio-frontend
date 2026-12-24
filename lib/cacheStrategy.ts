// Central CDN / HTTP cache policy for the Tuitio frontend.
//
// Kept as a plain module (no Next.js imports) so `next.config.ts` can apply
// the rules and unit tests can assert the policy without a running server.
// See docs/CACHING.md for the deployment and invalidation playbook.

export const CACHE_CONTROL = {
  // Content-hashed build output under /_next/static/*. A new deploy changes
  // the file name, so the URL itself is the cache key.
  immutableAsset: "public, max-age=31536000, immutable",
  // Stable public files (icons, banner) that are not content-hashed. Cache
  // for a day, then serve stale while the CDN refreshes in the background.
  staticAsset: "public, max-age=86400, stale-while-revalidate=604800",
  // Server-rendered HTML pages. Shared CDN cache for 30s with a 60s stale
  // window; browsers always revalidate so a deploy is picked up quickly.
  html: "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
  // Read-only REST proxy: on-chain state moves every ledger, so never cache.
  api: "no-store, max-age=0, must-revalidate",
  // Server-Sent Events: no cache, and no compression/transform buffering.
  stream: "no-cache, no-transform",
  // Web manifest changes rarely and is not hashed.
  manifest: "public, max-age=3600, stale-while-revalidate=86400",
} as const;

export interface CacheHeaderRule {
  source: string;
  headers: Array<{ key: string; value: string }>;
}

/**
 * Ordered header rules for next.config.ts. Later rules win when two match the
 * same path and header key, so the catch-all HTML rule comes first and the
 * more specific /api, /_next/static and /icons rules override it.
 */
export function cacheHeaderRules(): CacheHeaderRule[] {
  const cacheControl = (value: string): CacheHeaderRule["headers"] => [
    { key: "Cache-Control", value },
  ];

  // HTML routes are listed explicitly rather than with a catch-all: a
  // `/:path*` rule would also match /_next/static/* and override Next.js's
  // built-in immutable header for hashed assets.
  const htmlRoutes = [
    "/",
    "/grants/:path*",
    "/institutions",
    "/portfolio",
    "/institution",
    "/admin",
    "/sponsor",
    "/help",
    "/help/:path*",
  ];

  return [
    ...htmlRoutes.map((source) => ({ source, headers: cacheControl(CACHE_CONTROL.html) })),
    { source: "/api/stream/:path*", headers: cacheControl(CACHE_CONTROL.stream) },
    { source: "/api/:path*", headers: cacheControl(CACHE_CONTROL.api) },
    // /_next/static/* is left to Next.js: it already emits
    // `public, max-age=31536000, immutable` for content-hashed build assets,
    // and Next explicitly warns when a custom rule targets that path.
    { source: "/icons/:path*", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/banner.svg", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/file.svg", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/globe.svg", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/next.svg", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/vercel.svg", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/window.svg", headers: cacheControl(CACHE_CONTROL.staticAsset) },
    { source: "/manifest.webmanifest", headers: cacheControl(CACHE_CONTROL.manifest) },
  ];
}
