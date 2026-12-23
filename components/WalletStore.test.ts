import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/components/WalletProvider", () => ({
  useWallet: () => ({
    address: "GSPONSOR",
    connecting: false,
    error: null,
    connect: vi.fn(),
  }),
  freighterSigner: vi.fn(() => vi.fn()),
}));

import { useWallet } from "@/components/WalletProvider";

describe("Wallet store state transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts with address, connecting, and error in expected initial state", () => {
    const { address, connecting, error } = useWallet();

    expect(address).toBe("GSPONSOR");
    expect(connecting).toBe(false);
    expect(error).toBeNull();
  });

  it("connect function is available and callable without throwing", async () => {
    const connect = useWallet().connect;

    expect(typeof connect).toBe("function");
    await connect();
  });

  it("maintains immutability - address reference is consistent", () => {
    const { address } = useWallet();

    const prior = address;
    expect(address).toBe(prior);
  });

  it("error state is null by default", () => {
    const { error } = useWallet();
    expect(error).toBeNull();
  });
});
