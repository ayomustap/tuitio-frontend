// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Grant } from "@/lib/api";
import { getTokenMetadata } from "@/lib/token";
import { GrantRow } from "./GrantRow";

// Only the network read is stubbed; amount formatting is the real thing.
vi.mock("@/lib/token", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/token")>()),
  getTokenMetadata: vi.fn(),
}));

const SPONSOR = "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWXYZ";

const grant: Grant = {
  grant_id: 7,
  sponsor: SPONSOR,
  beneficiary: "GBENEFICIARY",
  institution: "GINSTITUTION",
  token: "CTOKEN",
  term_amount: 500_000_000,
  terms_total: 3,
  next_term: 1,
  status: "active",
  created_at: 0,
  locked_amount: 1_000_000_000,
};

// GrantRow is an async Server Component: await it, then render what it returns.
async function renderRow(overrides: Partial<Grant> = {}) {
  render(await GrantRow({ grant: { ...grant, ...overrides } }));
}

beforeEach(() => {
  vi.mocked(getTokenMetadata).mockResolvedValue({ symbol: "USDC", decimals: 7, name: "USD Coin" });
});
afterEach(cleanup);

describe("GrantRow", () => {
  it("links to the grant and shows its progress and amounts", async () => {
    await renderRow();

    expect(screen.getByRole("link").getAttribute("href")).toBe("/grants/7");
    expect(screen.getByText("Grant #7")).toBeDefined();
    expect(screen.getByText("1/3 settled")).toBeDefined();
    expect(screen.getByText("50 USDC")).toBeDefined();
    expect(screen.getByText("100 USDC")).toBeDefined();
    expect(screen.getByText("GSPO…WXYZ")).toBeDefined();
    expect(getTokenMetadata).toHaveBeenCalledWith("CTOKEN");
  });

  it.each([
    ["active", "Active"],
    ["completed", "Completed"],
    ["cancelled", "Cancelled"],
    ["suspended", "suspended"],
  ])("labels the %s status as %s", async (status, label) => {
    await renderRow({ status });
    expect(screen.getByText(label)).toBeDefined();
  });
});
