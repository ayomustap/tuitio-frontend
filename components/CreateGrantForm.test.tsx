// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const addr = (prefix: string) => prefix + "A".repeat(56 - prefix.length);
const SPONSOR = addr("GSPONSOR");
const STUDENT = addr("GSTUDENT");
const SCHOOL = addr("GSCHOOL");

const { institutionsMock, grantsMock, escrowClient, createGrant } = vi.hoisted(() => ({
  institutionsMock: vi.fn(),
  grantsMock: vi.fn(),
  escrowClient: vi.fn(),
  createGrant: vi.fn(),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: { institutions: institutionsMock, grants: grantsMock },
  };
});
vi.mock("@/lib/contracts", () => ({ escrowClient }));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({
    address: SPONSOR,
    connecting: false,
    error: null,
    connect: vi.fn(),
  }),
  freighterSigner: vi.fn(() => vi.fn()),
}));
vi.mock("./useTokenMetadata", () => ({
  useTokenMetadata: () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" }),
}));

import { CreateGrantForm } from "./CreateGrantForm";

function fillForm(container: HTMLElement, values: {
  beneficiary?: string;
  amount?: string;
  terms?: string;
}) {
  if (values.beneficiary !== undefined) {
    fireEvent.change(screen.getByPlaceholderText("G…"), {
      target: { value: values.beneficiary },
    });
  }
  const numbers = container.querySelectorAll('input[type="number"]');
  if (values.amount !== undefined) {
    fireEvent.change(numbers[0], { target: { value: values.amount } });
  }
  if (values.terms !== undefined) {
    fireEvent.change(numbers[1], { target: { value: values.terms } });
  }
}

beforeEach(() => {
  institutionsMock.mockReset().mockResolvedValue([
    {
      address: SCHOOL,
      payout: addr("GPAYOUT"),
      name: "Example University",
      country: "NG",
      status: "verified",
      registered_at: 1_760_000_000,
    },
  ]);
  grantsMock.mockReset().mockResolvedValue([]);
  createGrant.mockReset().mockResolvedValue({
    signAndSend: vi.fn().mockResolvedValue({
      sendTransactionResponse: { hash: "abc123" },
    }),
  });
  escrowClient.mockReset().mockResolvedValue({ create_grant: createGrant });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CreateGrantForm validation", () => {
  async function renderForm() {
    const utils = render(<CreateGrantForm />);
    await waitFor(() =>
      expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(SCHOOL),
    );
    return utils;
  }

  it("submits a valid grant with exact smallest-unit amounts", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "50", terms: "3" });
    fireEvent.submit(container.querySelector("form")!);

    // Submitting now opens a confirmation dialog; confirm it to run the tx.
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(createGrant).toHaveBeenCalledOnce());
    expect(createGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        sponsor: SPONSOR,
        beneficiary: STUDENT,
        institution: SCHOOL,
        term_amount: BigInt(500_000_000),
        terms_total: 3,
      }),
    );
  });

  it("blocks a zero amount before calling the contract", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "0", terms: "3" });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(screen.getByText(/Amount must be greater than zero/i)).toBeTruthy(),
    );
    expect(escrowClient).not.toHaveBeenCalled();
  });

  it("blocks a negative amount before calling the contract", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "-10", terms: "3" });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(screen.getByText(/Amount must be greater than zero/i)).toBeTruthy(),
    );
    expect(escrowClient).not.toHaveBeenCalled();
  });

  it("blocks zero and negative term counts", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "50", terms: "0" });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() =>
      expect(screen.getByText(/Number of terms must be at least 1/i)).toBeTruthy(),
    );

    fillForm(container, { terms: "-2" });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() =>
      expect(screen.getByText(/Number of terms must be at least 1/i)).toBeTruthy(),
    );
    expect(escrowClient).not.toHaveBeenCalled();
  });

  it("rejects an extremely long or special-character beneficiary address", async () => {
    const { container } = await renderForm();
    fillForm(container, {
      beneficiary: `${STUDENT}<script>alert(1)</script>`,
      amount: "50",
      terms: "3",
    });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(screen.getByText(/not a valid Stellar address/i)).toBeTruthy(),
    );
    expect(escrowClient).not.toHaveBeenCalled();

    fillForm(container, { beneficiary: "G" + "A".repeat(5000) });
    fireEvent.submit(container.querySelector("form")!);
    expect(escrowClient).not.toHaveBeenCalled();
  });

  it("rejects an amount with too many decimal places", async () => {
    const { container } = await renderForm();
    fillForm(container, {
      beneficiary: STUDENT,
      amount: "1.12345678",
      terms: "3",
    });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(screen.getByText(/too many decimal places/i)).toBeTruthy(),
    );
    expect(escrowClient).not.toHaveBeenCalled();
  });
});
