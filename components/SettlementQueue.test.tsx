// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { DueTerm } from "@/lib/api";
import { getTokenMetadata } from "@/lib/token";
import { SettlementQueue } from "./SettlementQueue";

vi.mock("@/lib/token", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/token")>()),
  getTokenMetadata: vi.fn(),
}));

// The sweep button is a wallet-driven client component; here only the ids the
// queue hands it matter.
vi.mock("./SweepDueButton", () => ({
  SweepDueButton: ({ initialDueGrantIds }: { initialDueGrantIds: number[] }) => (
    <button data-testid="sweep">{initialDueGrantIds.join(",")}</button>
  ),
}));

function dueTerm(overrides: Partial<DueTerm>): DueTerm {
  return {
    grant_id: 1,
    term_index: 0,
    release_after: 1_700_000_000,
    institution: "GINSTITUTIONAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWXYZ",
    term_amount: 250_000_000,
    token: "CTOKEN",
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(getTokenMetadata).mockImplementation(async (id: string) =>
    id === "CUSDC"
      ? { symbol: "USDC", decimals: 6, name: "USD Coin" }
      : { symbol: "XLM", decimals: 7, name: "Stellar Lumens" },
  );
});
afterEach(cleanup);

describe("SettlementQueue", () => {
  it("says nothing is due when the queue is empty", async () => {
    render(await SettlementQueue({ due: [] }));

    expect(screen.getByText(/Nothing is due right now/)).toBeDefined();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByTestId("sweep").textContent).toBe("");
  });

  it("lists each due term in order, formatted with its own token", async () => {
    render(
      await SettlementQueue({
        due: [
          dueTerm({ grant_id: 4 }),
          dueTerm({ grant_id: 9, term_index: 2, token: "CUSDC", term_amount: 75_000_000 }),
        ],
      }),
    );

    const [first, second] = screen.getAllByRole("listitem").map((li) => within(li));
    expect(first.getByRole("link").getAttribute("href")).toBe("/grants/4");
    expect(first.getByText("term 1")).toBeDefined();
    expect(first.getByText("25 XLM")).toBeDefined();
    expect(first.getByText("GINS…WXYZ")).toBeDefined();
    expect(second.getByText("term 3")).toBeDefined();
    expect(second.getByText("75 USDC")).toBeDefined();
    expect(screen.getByTestId("sweep").textContent).toBe("4,9");
  });
});
