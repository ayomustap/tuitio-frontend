import { describe, it, expect, vi } from "vitest";

// The factories run the first time a module is actually imported, so these
// flags show whether importing our code dragged the heavy SDKs in with it.
const loaded = vi.hoisted(() => ({ sdk: false, freighter: false }));
const from = vi.hoisted(() => vi.fn(async () => "client"));

vi.mock("@stellar/stellar-sdk", () => {
  loaded.sdk = true;
  return { contract: { Client: { from } } };
});
vi.mock("@stellar/freighter-api", () => {
  loaded.freighter = true;
  return { isConnected: vi.fn() };
});

describe("wallet and SDK code is loaded on demand", () => {
  it("does not load stellar-sdk until a contract client is built", async () => {
    const { escrowClient } = await import("./contracts");
    await import("./token");
    expect(loaded.sdk).toBe(false);

    await expect(escrowClient("GABC", vi.fn())).resolves.toBe("client");
    expect(loaded.sdk).toBe(true);
    expect(from).toHaveBeenCalledWith(expect.objectContaining({ publicKey: "GABC" }));
  });

  it("does not load Freighter until it is asked for", async () => {
    const { loadFreighter } = await import("./freighter");
    expect(loaded.freighter).toBe(false);

    await loadFreighter();
    expect(loaded.freighter).toBe(true);
  });
});
