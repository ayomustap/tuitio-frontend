// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  vi.stubEnv("NEXT_PUBLIC_FEATURE_FLAGS", "new_admin=on,beta=off,rollout=50,plain");
  vi.stubEnv("NEXT_PUBLIC_FEATURE_FLAGS_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("feature flag system (#151)", () => {
  it("parses boolean, disabled, rollout and shorthand entries", async () => {
    const flags = await import("./featureFlags");
    const map = flags.parseFeatureFlags("new_admin=on,beta=off,rollout=50,plain,weird=maybe");
    expect(map.new_admin).toBe(true);
    expect(map.beta).toBe(false);
    expect(map.rollout).toEqual({ enabled: true, rolloutPercent: 50 });
    expect(map.plain).toBe(true);
    expect(map.weird).toBeUndefined();
  });

  it("evaluates enabled and disabled flags", async () => {
    const flags = await import("./featureFlags");
    expect(flags.isFeatureEnabled("new_admin")).toBe(true);
    expect(flags.isFeatureEnabled("beta")).toBe(false);
    expect(flags.isFeatureEnabled("unknown_flag")).toBe(false);
    expect(flags.isFeatureEnabled("plain")).toBe(true);
  });

  it("buckets percentage rollouts deterministically", async () => {
    const flags = await import("./featureFlags");
    for (let i = 0; i < 100; i++) {
      const user = `user-${i}`;
      const expected = flags.bucketOf(`rollout:${user}`) < 50;
      expect(flags.isFeatureEnabled("rollout", user)).toBe(expected);
    }
  });

  it("assigns weighted variants deterministically", async () => {
    const flags = await import("./featureFlags");
    const first = flags.getFlagVariant("plain", ["control", "guided"], "user-a");
    expect(["control", "guided"]).toContain(first);
    expect(flags.getFlagVariant("plain", ["control", "guided"], "user-a")).toBe(first);
    expect(flags.getFlagVariant("beta", ["control", "guided"], "user-a")).toBeNull();
  });

  it("loads runtime flags from the remote URL and lets them override env", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_FLAGS_URL", "https://flags.example/flags.json");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        flags: {
          new_admin: false,
          remote_only: true,
          weighted: { enabled: true, variants: { control: 1, guided: 3 } },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const flags = await import("./featureFlags");

    const loaded = await flags.loadFeatureFlags({ force: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://flags.example/flags.json",
      { cache: "no-store" },
    );
    expect(loaded.new_admin).toBe(false);
    expect(flags.isFeatureEnabled("remote_only")).toBe(true);
    expect(flags.isFeatureEnabled("new_admin")).toBe(false);
    expect(flags.getFlagVariant("weighted", ["control", "guided"], "user-a")).toBeTruthy();
  });

  it("keeps previous flags when the remote fetch fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_FLAGS_URL", "https://flags.example/flags.json");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const flags = await import("./featureFlags");
    await flags.loadFeatureFlags({ force: true });
    expect(flags.isFeatureEnabled("new_admin")).toBe(true);
  });
});
