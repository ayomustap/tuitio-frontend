/* Tuitio service worker: offline grant viewing + cached app shell.
 *
 * - Static assets and icons: cache-first.
 * - API GET reads: network-first, falling back to the last cached response.
 * - Navigations: network-first, cached page fallback, then /offline.
 * - Failed GET reads are queued and replayed on reconnect/background sync.
 * - PREFETCH_ROUTE messages warm the page cache for hovered grant rows.
 */

const VERSION = "tuitio-v1";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const DATA_CACHE = `${VERSION}-data`;
const QUEUE_CACHE = `${VERSION}-queue`;
const EXPECTED_CACHES = [STATIC_CACHE, PAGE_CACHE, DATA_CACHE, QUEUE_CACHE];

const PRECACHE_URLS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const MAX_PAGE_ENTRIES = 30;
const MAX_DATA_ENTRIES = 120;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const res = await fetch(new Request(url, { cache: "reload" }));
            if (res && res.ok) await cache.put(url, res.clone());
          } catch {
            // A single missing precache asset must not fail installation.
          }
        }),
      );
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("tuitio-") && !EXPECTED_CACHES.includes(key))
          .map((key) => caches.delete(key)),
      );
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.disable();
        } catch {
          // Older browsers may not support it.
        }
      }
      await self.clients.claim();
    })(),
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.slice(0, keys.length - maxEntries);
  await Promise.all(excess.map((key) => cache.delete(key)));
}

function isStaticAsset(pathname, destination) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/favicon.ico" ||
    destination === "font" ||
    destination === "style" ||
    destination === "script" ||
    destination === "image"
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res && res.ok) {
    cache.put(request, res.clone()).catch(() => {});
  }
  return res;
}

async function queueFailedRequest(request) {
  try {
    const cache = await caches.open(QUEUE_CACHE);
    await cache.put(
      new Request(request.url, { method: "GET" }),
      new Response(JSON.stringify({ url: request.url, queuedAt: Date.now() }), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    if (self.registration.sync) {
      await self.registration.sync.register("tuitio-sync");
    }
  } catch {
    // Queueing is best-effort.
  }
}

async function handleApi(request) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/stream/")) {
    // SSE must never be cached or buffered.
    return fetch(request);
  }

  let cached = null;
  try {
    const cache = await caches.open(DATA_CACHE);
    cached = await cache.match(request);
  } catch {
    cached = null;
  }

  try {
    const res = await fetch(request);
    if (res && res.ok) {
      const cache = await caches.open(DATA_CACHE);
      cache.put(request, res.clone()).then(() => trimCache(DATA_CACHE, MAX_DATA_ENTRIES)).catch(() => {});
      return res;
    }
    // A cold/unreachable backend proxying as 5xx: prefer previously cached data.
    if (res && res.status >= 500 && cached) return cached;
    return res;
  } catch {
    if (cached) return cached;
    await queueFailedRequest(request);
    return new Response(JSON.stringify({ error: "offline", cached: false }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

async function offlineFallback() {
  const cache = await caches.open(STATIC_CACHE);
  const offline = await cache.match("/offline");
  if (offline) return offline;
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline — Tuitio</title></head><body style="background:#0a0a0a;color:#ededed;font-family:system-ui;padding:2rem"><h1>You are offline</h1><p>Tuitio is showing cached data in read-only mode. Reconnect to load fresh grants and enable actions.</p><p><a href="/" style="color:#7dd3fc">Retry</a></p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

async function handleNavigate(request) {
  try {
    const res = await fetch(request);
    if (res && res.ok) {
      const cache = await caches.open(PAGE_CACHE);
      cache.put(request, res.clone()).then(() => trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES)).catch(() => {});
      return res;
    }
    const cached = await caches.match(request);
    return cached || (await offlineFallback());
  } catch {
    try {
      const cached = await caches.match(request);
      if (cached) return cached;
      const cache = await caches.open(PAGE_CACHE);
      const match = await cache.match(request, { ignoreSearch: true });
      if (match) return match;
    } catch {
      // Fall through to the offline page.
    }
    return offlineFallback();
  }
}

async function handlePageRequest(request) {
  try {
    const res = await fetch(request);
    if (res && res.ok) {
      const cache = await caches.open(PAGE_CACHE);
      cache.put(request, res.clone()).catch(() => {});
    }
    return res;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: "offline" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(request));
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    event.respondWith(handleApi(request));
    return;
  }

  if (isStaticAsset(url.pathname, request.destination)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(handlePageRequest(request));
});

async function flushQueue() {
  const cache = await caches.open(QUEUE_CACHE);
  const keys = await cache.keys();
  const synced = [];
  for (const key of keys) {
    try {
      const res = await fetch(key, { cache: "no-store" });
      if (res && res.ok) {
        const data = await caches.open(DATA_CACHE);
        await data.put(key, res.clone());
        await cache.delete(key);
        synced.push(key.url);
      }
    } catch {
      // Still offline; leave the request queued.
    }
  }
  if (synced.length > 0) {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      client.postMessage({ type: "SYNC_COMPLETE", urls: synced });
    }
  }
  return synced;
}

self.addEventListener("sync", (event) => {
  if (event.tag === "tuitio-sync") {
    event.waitUntil(flushQueue());
  }
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (data.type === "FLUSH_PENDING") {
    event.waitUntil(flushQueue());
    return;
  }
  if (
    data.type === "PREFETCH_ROUTE" &&
    typeof data.url === "string" &&
    data.url.startsWith("/")
  ) {
    event.waitUntil(
      (async () => {
        try {
          const target = new URL(data.url, self.location.origin);
          const res = await fetch(target.href, {
            cache: "no-store",
            headers: { Accept: "text/html" },
          });
          if (res && res.ok) {
            const cache = await caches.open(PAGE_CACHE);
            await cache.put(new Request(target.href), res.clone());
            await trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES);
          }
        } catch {
          // Offline or target unavailable; nothing to warm.
        }
      })(),
    );
  }
});
