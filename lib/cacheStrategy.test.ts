import { describe, expect, it } from "vitest";
import { CACHE_CONTROL, cacheHeaderRules } from "./cacheStrategy";

function cacheControlFor(source: string): string | undefined {
  return cacheHeaderRules()
    .filter((rule) => rule.source === source)
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Cache-Control")?.value;
}

describe("cache header policy", () => {
  it("marks hashed build assets as immutable for a year", () => {
    // Next.js emits this built-in header for /_next/static/*; we do not add a
    // competing rule because Next.js warns on custom rules for that path.
    expect(CACHE_CONTROL.immutableAsset).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(cacheControlFor("/_next/static/:path*")).toBeUndefined();
  });

  it("caches HTML at the CDN briefly and always revalidates in the browser", () => {
    expect(CACHE_CONTROL.html).toBe(
      "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
    );
    for (const route of ["/", "/grants/:path*", "/institutions", "/portfolio", "/help/:path*"]) {
      expect(cacheControlFor(route)).toBe(CACHE_CONTROL.html);
    }
  });

  it("never caches dynamic API responses and does not transform streams", () => {
    expect(CACHE_CONTROL.api).toContain("no-store");
    expect(CACHE_CONTROL.stream).toBe("no-cache, no-transform");
    expect(cacheControlFor("/api/:path*")).toBe(CACHE_CONTROL.api);
    expect(cacheControlFor("/api/stream/:path*")).toBe(CACHE_CONTROL.stream);
  });

  it("gives stable public assets a shorter cache with stale-while-revalidate", () => {
    expect(cacheControlFor("/icons/:path*")).toBe(CACHE_CONTROL.staticAsset);
    expect(CACHE_CONTROL.staticAsset).toContain("stale-while-revalidate");
    expect(cacheControlFor("/manifest.webmanifest")).toBe(CACHE_CONTROL.manifest);
  });

  it("does not override Next.js immutable headers for hashed assets", () => {
    const sources = cacheHeaderRules().map((rule) => rule.source);
    expect(sources).not.toContain("/:path*");
    expect(sources.some((source) => source.startsWith("/_next"))).toBe(false);
    expect(sources.indexOf("/api/stream/:path*")).toBeLessThan(
      sources.indexOf("/api/:path*"),
    );
  });
});
