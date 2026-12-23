// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Grant } from "@/lib/api";
import { cacheGrantDetail, clearOfflineCache } from "@/lib/offlineCache";

vi.mock("./useTokenMetadata", () => ({
  useTokenMetadataMap: () => new Map(),
  useTokenMetadata: () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" }),
}));

import { OfflineGrants } from "./OfflineGrants";

const grant: Grant = {
  grant_id: 7,
  sponsor: "GSPONSOR",
  beneficiary: "GSTUDENT",
  institution: "GSCHOOL",
  token: "CTOKEN",
  term_amount: 10_000_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_700_000_000,
  locked_amount: 30_000_000,
};

afterEach(() => {
  cleanup();
  clearOfflineCache();
});

describe("offline grant viewing (#141)", () => {
  it("shows cached grants read-only with a clear offline notice", async () => {
    cacheGrantDetail({
      grant,
      terms: [
        {
          grant_id: 7,
          term_index: 0,
          status: "released",
          attested_at: 1_700_000_100,
          release_after: 1_700_000_200,
        },
      ],
      institution: {
        address: "GSCHOOL",
        payout: "GPAYOUT",
        name: "Example University",
        country: "NG",
        status: "verified",
        registered_at: 1_700_000_000,
      },
    });

    render(<OfflineGrants />);
    await waitFor(() => expect(screen.getByText("Grant #7")).toBeTruthy());
    expect(screen.getByText(/Read-only offline copy/)).toBeTruthy();
    expect(screen.getByText(/Example University/)).toBeTruthy();
    expect(screen.getByText(/Released to institution/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("explains when nothing has been cached yet", async () => {
    render(<OfflineGrants />);
    await waitFor(() =>
      expect(screen.getByText(/No grants have been cached/)).toBeTruthy(),
    );
  });
});
