import { describe, it, expect } from "vitest";
import { classifyWalletError, walletErrorMessage } from "./walletErrors";

describe("classifyWalletError", () => {
  it("maps a locked wallet to an unlock instruction", () => {
    const result = classifyWalletError(new Error("Freighter wallet is locked"));
    expect(result.kind).toBe("locked");
    expect(result.message).toMatch(/unlock/i);
  });

  it("maps a locked error object with a code", () => {
    const result = classifyWalletError({ code: "WALLET_LOCKED" });
    expect(result.kind).toBe("locked");
  });

  it("maps a user rejection to a no-transaction message", () => {
    const result = classifyWalletError(new Error("User declined access"));
    expect(result.kind).toBe("rejected");
    expect(result.message).toMatch(/no transaction was sent/i);
  });

  it("maps Freighter's declined signature message", () => {
    const result = classifyWalletError(new Error("Transaction was rejected by user"));
    expect(result.kind).toBe("rejected");
  });

  it("maps a missing extension to an install instruction", () => {
    const result = classifyWalletError(new Error("Freighter is not installed"));
    expect(result.kind).toBe("not_installed");
    expect(result.message).toMatch(/install/i);
  });

  it("maps a wrong-network error to a network switch instruction", () => {
    const result = classifyWalletError(new Error("Wrong network"));
    expect(result.kind).toBe("network");
    expect(result.message).toMatch(/switch/i);
  });

  it("uses the caller's fallback for unrelated failures", () => {
    const result = classifyWalletError(
      new Error("HostError: balance is insufficient"),
      "Not enough XLM.",
    );
    expect(result.kind).toBe("unknown");
    expect(result.message).toBe("Not enough XLM.");
  });

  it("handles non-Error thrown values", () => {
    expect(classifyWalletError("user cancelled").kind).toBe("rejected");
    expect(classifyWalletError(null).kind).toBe("unknown");
  });

  it("walletErrorMessage returns the classified message", () => {
    expect(walletErrorMessage(new Error("wallet is locked"))).toMatch(/unlock/i);
  });
});
