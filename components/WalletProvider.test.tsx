// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import * as freighter from "@stellar/freighter-api";
import { WalletProvider, useWallet, freighterSigner } from "./WalletProvider";

vi.mock("@stellar/freighter-api", () => ({
  isConnected: vi.fn(),
  getAddress: vi.fn(),
  requestAccess: vi.fn(),
  getNetworkDetails: vi.fn(),
  signTransaction: vi.fn(),
}));

const TESTNET = "Test SDF Network ; September 2015";
const MAINNET = "Public Global Stellar Network ; September 2015";
const ADDRESS = "GWALLET";

const api = vi.mocked(freighter);

function onNetwork(networkPassphrase: string) {
  api.getNetworkDetails.mockResolvedValue({
    network: "",
    networkUrl: "",
    networkPassphrase,
  });
}

const renderWallet = () => renderHook(() => useWallet(), { wrapper: WalletProvider });

/** Lets the restore-on-mount effect run to completion. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

beforeEach(() => {
  vi.resetAllMocks();
  api.isConnected.mockResolvedValue({ isConnected: false });
  api.getAddress.mockResolvedValue({ address: ADDRESS });
  api.requestAccess.mockResolvedValue({ address: ADDRESS });
  onNetwork(TESTNET);
});
afterEach(cleanup);

describe("WalletProvider connect", () => {
  it("starts disconnected without prompting the wallet", async () => {
    const { result } = renderWallet();
    await settle();

    expect(result.current).toMatchObject({ address: null, network: null, error: null });
    expect(api.requestAccess).not.toHaveBeenCalled();
  });

  it("restores an installed, authorized wallet on mount", async () => {
    api.isConnected.mockResolvedValue({ isConnected: true });
    const { result } = renderWallet();

    await waitFor(() => expect(result.current.network).toBe(TESTNET));
    expect(result.current.address).toBe(ADDRESS);
  });

  it("stays quiet when Freighter is unavailable on mount", async () => {
    api.isConnected.mockRejectedValue(new Error("not installed"));
    const { result } = renderWallet();
    await settle();

    expect(result.current).toMatchObject({ address: null, error: null });
  });

  it("requests access and records the address and network", async () => {
    const { result } = renderWallet();
    await act(() => result.current.connect());

    expect(result.current).toMatchObject({
      address: ADDRESS,
      network: TESTNET,
      connecting: false,
      error: null,
    });
  });

  it("reports a rejected request", async () => {
    api.requestAccess.mockRejectedValue(new Error("User declined"));
    const { result } = renderWallet();
    await act(() => result.current.connect());

    expect(result.current).toMatchObject({
      address: null,
      connecting: false,
      error: "You rejected the signature request. No transaction was sent.",
    });
  });

  it("reports an empty address as an error", async () => {
    api.requestAccess.mockResolvedValue({ address: "" });
    const { result } = renderWallet();
    await act(() => result.current.connect());

    expect(result.current.error).toBe("Could not connect. Is Freighter installed?");
  });
});

describe("WalletProvider disconnect", () => {
  it("clears the address and network, and allows reconnecting", async () => {
    const { result } = renderWallet();
    await act(() => result.current.connect());

    act(() => result.current.disconnect());
    expect(result.current).toMatchObject({ address: null, network: null, error: null });

    await act(() => result.current.connect());
    expect(result.current.address).toBe(ADDRESS);
  });

  it("stops watching the network", async () => {
    const { result } = renderWallet();
    await act(() => result.current.connect());
    act(() => result.current.disconnect());
    api.getNetworkDetails.mockClear();

    window.dispatchEvent(new Event("focus"));
    await settle();

    expect(api.getNetworkDetails).not.toHaveBeenCalled();
  });
});

describe("WalletProvider network change", () => {
  it.each([
    ["the window regains focus", () => window.dispatchEvent(new Event("focus"))],
    ["the tab becomes visible", () => document.dispatchEvent(new Event("visibilitychange"))],
  ])("picks up a switched network when %s", async (_, comeBack) => {
    const { result } = renderWallet();
    await act(() => result.current.connect());

    onNetwork(MAINNET);
    comeBack();

    await waitFor(() => expect(result.current.network).toBe(MAINNET));
  });

  it.each([
    [
      "returns an error",
      () =>
        api.getNetworkDetails.mockResolvedValue({
          network: "",
          networkUrl: "",
          networkPassphrase: "",
          error: { code: -1, message: "locked" },
        }),
    ],
    ["throws", () => api.getNetworkDetails.mockRejectedValue(new Error("gone"))],
  ])("forgets the network when Freighter %s", async (_, fail) => {
    const { result } = renderWallet();
    await act(() => result.current.connect());

    fail();
    window.dispatchEvent(new Event("focus"));

    await waitFor(() => expect(result.current.network).toBeNull());
    expect(result.current.address).toBe(ADDRESS);
  });
});

describe("freighterSigner", () => {
  it("signs for the given network and address", async () => {
    const signed = { signedTxXdr: "signed", signerAddress: ADDRESS };
    api.signTransaction.mockResolvedValue(signed);

    await expect(freighterSigner(TESTNET, ADDRESS)("xdr")).resolves.toEqual(signed);
    expect(api.signTransaction).toHaveBeenCalledWith("xdr", {
      networkPassphrase: TESTNET,
      address: ADDRESS,
    });
  });

  it("throws when Freighter returns no signature", async () => {
    api.signTransaction.mockResolvedValue({ signedTxXdr: "", signerAddress: "" });

    await expect(freighterSigner(TESTNET, null)("xdr")).rejects.toThrow("declined to sign");
  });
});
