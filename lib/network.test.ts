import { describe, it, expect } from "vitest";
import {
  TESTNET_BANNER_DISMISSED_KEY,
  isTestnet,
  isBannerDismissed,
  dismissBanner,
} from "./network";

describe("isTestnet", () => {
  it("recognises the Stellar testnet passphrase", () => {
    expect(isTestnet("Test SDF Network ; September 2015")).toBe(true);
  });

  it("does not flag the public network", () => {
    expect(isTestnet("Public Global Stellar Network ; September 2015")).toBe(false);
  });

  it("fails safe for unknown passphrases", () => {
    expect(isTestnet("Something else")).toBe(true);
  });
});

describe("banner dismissal persistence", () => {
  function memoryStorage() {
    const store = new Map<string, string>();
    return {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
  }

  it("starts undismissed", () => {
    expect(isBannerDismissed(memoryStorage())).toBe(false);
  });

  it("persists dismissal across reads", () => {
    const storage = memoryStorage();
    dismissBanner(storage);
    expect(storage.getItem(TESTNET_BANNER_DISMISSED_KEY)).toBe("1");
    expect(isBannerDismissed(storage)).toBe(true);
  });

  it("treats missing or throwing storage as undismissed", () => {
    expect(isBannerDismissed(null)).toBe(false);
    expect(
      isBannerDismissed({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe(false);
  });
});
