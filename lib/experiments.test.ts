// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  vi.stubEnv("NEXT_PUBLIC_FEATURE_FLAGS", "experiment_grant_creation_flow=on");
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

describe("A/B testing infrastructure (#152)", () => {
  it("returns null and keeps control when the experiment flag is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_FLAGS", "experiment_grant_creation_flow=off");
    const experiments = await import("./experiments");
    expect(experiments.assignExperiment("grant_creation_flow", "user-a")).toBeNull();
  });

  it("assigns a deterministic variant and persists it", async () => {
    const experiments = await import("./experiments");
    const first = experiments.assignExperiment("grant_creation_flow", "user-a");
    expect(["control", "guided"]).toContain(first);
    expect(experiments.assignExperiment("grant_creation_flow", "user-a")).toBe(first);
    expect(
      window.localStorage.getItem("tuitio:experiment:grant_creation_flow"),
    ).toBe(first);
  });

  it("tracks exposure once and conversion with experiment/variant props", async () => {
    const experiments = await import("./experiments");
    const variant = experiments.assignExperiment("grant_creation_flow", "user-a")!;
    await experiments.trackExperimentExposure("grant_creation_flow", variant);
    await experiments.trackExperimentExposure("grant_creation_flow", variant);
    await experiments.trackExperimentConversion("grant_creation_flow", variant, {
      terms: 3,
      token: "XLM",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const exposure = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(exposure.n).toBe("experiment_exposure");
    expect(exposure.p).toEqual({
      experiment: "grant_creation_flow",
      variant,
    });

    const conversion = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(conversion.n).toBe("grant_create");
    expect(conversion.p).toEqual({
      experiment: "grant_creation_flow",
      variant,
      terms: 3,
      token: "XLM",
    });
  });

  it("ignores unknown experiments and invalid variants", async () => {
    const experiments = await import("./experiments");
    expect(experiments.assignExperiment("missing", "user-a")).toBeNull();
    await experiments.trackExperimentConversion("grant_creation_flow", "nope");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
