#!/usr/bin/env node
// Verify CDN cache headers against a running deployment.
//
// Usage: pnpm verify:cache https://tuitio-frontend.vercel.app
//
// Checks the four cache classes from docs/CACHING.md:
//   - HTML pages         public, s-maxage=30, stale-while-revalidate=60
//   - Hashed JS/CSS      public, max-age=31536000, immutable
//   - Static icons       public, max-age=86400, stale-while-revalidate
//   - API proxy          no-store
// Exits non-zero if any header is missing or does not match.

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");

function expectHeader(res, name, expected) {
  const value = res.headers.get(name) ?? "";
  if (!value.includes(expected)) {
    throw new Error(
      `${res.url}: expected ${name} to include "${expected}", got "${value || "<missing>"}"`,
    );
  }
}

async function check(label, path, name, expected, { allowErrorStatus = false } = {}) {
  const res = await fetch(`${base}${path}`, { redirect: "manual" });
  if (!res.ok && res.status !== 304 && !allowErrorStatus) {
    throw new Error(`${label}: ${path} returned HTTP ${res.status}`);
  }
  expectHeader(res, name, expected);
  console.log(`ok  ${label}: ${name}: ${res.headers.get(name)}`);
  return res;
}

async function main() {
  const html = await check(
    "html",
    "/",
    "cache-control",
    "s-maxage=30, stale-while-revalidate=60",
  );

  // Find one content-hashed build asset referenced by the HTML.
  const body = await html.text();
  const asset = body.match(/\/_next\/static\/[^"'\\]+\.(?:js|css)/)?.[0];
  if (!asset) throw new Error("Could not find a /_next/static asset in / HTML");
  await check("immutable asset", asset, "cache-control", "max-age=31536000, immutable");

  await check("static icon", "/icons/icon-192.png", "cache-control", "stale-while-revalidate=604800");
  await check("manifest", "/manifest.webmanifest", "cache-control", "max-age=3600");
  // The backend may be cold or absent locally; the proxy's 502 must still be
  // uncached, so check the header regardless of status.
  await check("api", "/api/stats", "cache-control", "no-store", {
    allowErrorStatus: true,
  });

  console.log("\nAll cache header checks passed for", base);
}

main().catch((err) => {
  console.error("Cache header check failed:", err.message);
  process.exit(1);
});
