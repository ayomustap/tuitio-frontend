// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "tuitio.example");
  vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_HOST", "https://plausible.io");
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
  Object.defineProperty(navigator, "doNotTrack", { value: undefined, configurable: true });
  Object.defineProperty(navigator, "globalPrivacyControl", { value: false, configurable: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("privacy-respecting analytics (#150)", () => {
  it("sends a page view and custom event to the Plausible Events API", async () => {
    const analytics = await import("./telemetry");

    await analytics.trackPageView("/sponsor");
    await analytics.trackEvent("grant_create", { terms: 3, token: "XLM", empty: undefined });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://plausible.io/api/event");
    expect(init).toMatchObject({ method: "POST", credentials: "omit" });
    const pageBody = JSON.parse(init.body);
    expect(pageBody).toMatchObject({
      n: "page_view",
      d: "tuitio.example",
    });
    expect(pageBody.u).toMatch(/\/sponsor$/);

    const eventBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(eventBody).toMatchObject({
      n: "grant_create",
      d: "tuitio.example",
      p: { terms: 3, token: "XLM" },
    });
    expect(eventBody.p.empty).toBeUndefined();
  });

  it("does nothing when no analytics domain is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "");
    const analytics = await import("./telemetry");
    await analytics.trackEvent("wallet_connect");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("respects Do Not Track", async () => {
    Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true });
    const analytics = await import("./telemetry");
    expect(analytics.isDoNotTrackEnabled()).toBe(true);
    await analytics.trackEvent("wallet_connect");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tracks an event at most once per key", async () => {
    const analytics = await import("./telemetry");
    await analytics.trackOnce("exposure:grant_creation_flow:guided", "experiment_exposure", {
      experiment: "grant_creation_flow",
      variant: "guided",
    });
    await analytics.trackOnce("exposure:grant_creation_flow:guided", "experiment_exposure", {
      experiment: "grant_creation_flow",
      variant: "guided",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
