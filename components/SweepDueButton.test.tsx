// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { contract } from "@stellar/stellar-sdk";

const { sweep, escrowClient, refresh, fetchMock } = vi.hoisted(() => ({
  sweep: vi.fn(),
  escrowClient: vi.fn(),
  refresh: vi.fn(),
  fetchMock: vi.fn(),
}));

vi.mock("@/lib/contracts", () => ({ escrowClient }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({
    address: "GSPONSOR",
    connecting: false,
    error: null,
    connect: vi.fn(),
  }),
  freighterSigner: vi.fn(() => vi.fn()),
}));

import { SweepDueButton } from "./SweepDueButton";

function dueTerms(ids: number[]) {
  return ids.map((grant_id) => ({
    grant_id,
    term_index: 0,
    release_after: 1_760_000_000,
    institution: "GSCHOOL",
    term_amount: 10_000_000,
    token: "CTOKEN",
  }));
}

function mockSweepBatch(settled: number, hash: string) {
  return {
    signAndSend: vi.fn().mockResolvedValue({
      result: new contract.Ok(settled),
      sendTransactionResponse: { hash },
    }),
  };
}

const IDS = Array.from({ length: 45 }, (_, i) => i + 1);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("SweepDueButton multi-batch sweep", () => {
  it("sends 45 due grants in batches of 20 and summarises the contract results", async () => {
    vi.stubGlobal(
      "fetch",
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({ items: dueTerms(IDS) }),
      }),
    );
    escrowClient.mockResolvedValue({ sweep });
    sweep
      .mockResolvedValueOnce(mockSweepBatch(18, "hash-batch-1"))
      .mockResolvedValueOnce(mockSweepBatch(4, "hash-batch-2"))
      .mockResolvedValueOnce(mockSweepBatch(5, "hash-batch-3"));

    const { container } = render(<SweepDueButton initialDueGrantIds={IDS} />);
    fireEvent.click(screen.getByRole("button", { name: "Release all due (45)" }));

    await waitFor(() => {
      expect(container.textContent).toContain(
        "Contract reported 27 terms settled and 18 skipped (out of 45 submitted).",
      );
    });

    expect(escrowClient).toHaveBeenCalledOnce();
    expect(sweep).toHaveBeenCalledTimes(3);
    expect(sweep).toHaveBeenNthCalledWith(1, { grant_ids: IDS.slice(0, 20) });
    expect(sweep).toHaveBeenNthCalledWith(2, { grant_ids: IDS.slice(20, 40) });
    expect(sweep).toHaveBeenNthCalledWith(3, { grant_ids: IDS.slice(40) });

    expect(container.textContent).toContain("hash-batch-1".slice(0, 16));
    expect(container.textContent).toContain("hash-batch-2".slice(0, 16));
    expect(container.textContent).toContain("hash-batch-3".slice(0, 16));
    expect(screen.queryByRole("button", { name: /Signing|Settling/ })).toBeNull();
  });

  it("keeps the summary for batches already sent when a later batch fails", async () => {
    vi.stubGlobal(
      "fetch",
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({ items: dueTerms(IDS) }),
      }),
    );
    escrowClient.mockResolvedValue({ sweep });
    sweep
      .mockResolvedValueOnce(mockSweepBatch(18, "hash-batch-1"))
      .mockRejectedValueOnce(new Error("Freighter declined to sign the transaction"));

    const { container } = render(<SweepDueButton initialDueGrantIds={IDS} />);
    fireEvent.click(screen.getByRole("button", { name: "Release all due (45)" }));

    await waitFor(() => {
      // The raw "declined to sign" error is mapped to a friendlier,
      // user-facing message by lib/walletErrors before it is displayed.
      expect(container.textContent).toContain(
        "You rejected the signature request. No transaction was sent.",
      );
    });
    expect(container.textContent).toContain(
      "Contract reported 18 terms settled and 2 skipped (out of 20 submitted).",
    );
    expect(sweep).toHaveBeenCalledTimes(2);
  });
});
