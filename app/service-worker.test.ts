import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("service worker (#141)", () => {
  const source = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");

  it("handles install, activate, fetch, sync and messages", () => {
    expect(source).toContain('addEventListener("install"');
    expect(source).toContain('addEventListener("activate"');
    expect(source).toContain('addEventListener("fetch"');
    expect(source).toContain('addEventListener("sync"');
    expect(source).toContain('addEventListener("message"');
  });

  it("precaches the offline page and app icons", () => {
    expect(source).toContain('"/offline"');
    expect(source).toContain('"/manifest.webmanifest"');
    expect(source).toContain("/icons/icon-192.png");
  });

  it("caches API reads and falls back to cached pages when offline", () => {
    expect(source).toContain("DATA_CACHE");
    expect(source).toContain("PAGE_CACHE");
    expect(source).toContain("offlineFallback");
    expect(source).toContain("QUEUE_CACHE");
    expect(source).toContain('"tuitio-sync"');
  });

  it("supports route prefetching and pending-flush messages", () => {
    expect(source).toContain("PREFETCH_ROUTE");
    expect(source).toContain("FLUSH_PENDING");
    expect(source).toContain("SYNC_COMPLETE");
  });
});
