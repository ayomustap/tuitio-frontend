// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearPendingActions,
  clearSyncedPendingUrls,
  enqueuePendingAction,
  flushPendingActions,
  getPendingActions,
  PENDING_ACTIONS_KEY,
  removePendingAction,
} from "./offlineQueue";

beforeEach(() => {
  clearPendingActions();
});

afterEach(() => {
  clearPendingActions();
  vi.restoreAllMocks();
});

describe("pending action queue (#141)", () => {
  it("queues a failed GET and coalesces duplicate URLs", () => {
    const first = enqueuePendingAction("/api/grants?sponsor=G1", 100);
    const again = enqueuePendingAction("/api/grants?sponsor=G1", 200);
    expect(first?.id).toBe(again?.id);
    expect(getPendingActions()).toHaveLength(1);
    expect(getPendingActions()[0].url).toBe("/api/grants?sponsor=G1");
  });

  it("removes individual and synced actions", () => {
    const a = enqueuePendingAction("/api/stats", 1)!;
    enqueuePendingAction("/api/grants", 2);
    removePendingAction(a.id);
    expect(getPendingActions().map((p) => p.url)).toEqual(["/api/grants"]);

    expect(clearSyncedPendingUrls(["/api/grants"])).toBe(1);
    expect(getPendingActions()).toEqual([]);
  });

  it("flushes successfully replayed actions and keeps failures for retry", async () => {
    enqueuePendingAction("/api/stats", 1);
    enqueuePendingAction("/api/grants", 2);
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === "/api/stats") return Promise.resolve({ ok: true });
      return Promise.reject(new TypeError("still offline"));
    });

    const result = await flushPendingActions(fetchMock as unknown as typeof fetch);
    expect(result).toEqual({ synced: 1, failed: 1, remaining: 1 });
    expect(fetchMock).toHaveBeenCalledWith("/api/stats", { cache: "no-store" });
    const remaining = getPendingActions();
    expect(remaining).toHaveLength(1);
    expect(remaining[0]).toMatchObject({ url: "/api/grants", attempts: 1 });
  });

  it("ignores malformed persisted state", () => {
    window.localStorage.setItem(PENDING_ACTIONS_KEY, JSON.stringify([{ nope: true }]));
    expect(getPendingActions()).toEqual([]);
  });
});
