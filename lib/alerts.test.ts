import { describe, it, expect } from "vitest";
import type { DueTerm, Grant } from "./api";
import { sponsorDueTerms, distinctGrantCount, fetchSponsorDueTerms } from "./alerts";

function due(grantId: number, termIndex = 0): DueTerm {
  return {
    grant_id: grantId,
    term_index: termIndex,
    release_after: 1000 + grantId,
    institution: "G_INST",
    term_amount: 100,
    token: "G_TOKEN",
  };
}

function grant(id: number): Grant {
  return {
    grant_id: id,
    sponsor: "G_SPONSOR",
    beneficiary: "G_BEN",
    institution: "G_INST",
    token: "G_TOKEN",
    term_amount: 1,
    terms_total: 1,
    next_term: 0,
    status: "active",
    created_at: 0,
    locked_amount: 1,
  };
}

describe("sponsorDueTerms", () => {
  it("keeps only the queue entries whose grant belongs to the sponsor", () => {
    const queue = [due(1), due(2), due(3)];
    expect(sponsorDueTerms(queue, [2, 3, 9])).toEqual([due(2), due(3)]);
  });

  it("preserves the queue's original order, not the sponsor-id order", () => {
    const queue = [due(5), due(1), due(3)];
    expect(sponsorDueTerms(queue, [1, 3, 5]).map((d) => d.grant_id)).toEqual([5, 1, 3]);
  });

  it("returns nothing when none of the sponsor's grants are due", () => {
    expect(sponsorDueTerms([due(1), due(2)], [7, 8])).toEqual([]);
  });

  it("returns nothing for a sponsor with no grants", () => {
    expect(sponsorDueTerms([due(1)], [])).toEqual([]);
  });
});

describe("distinctGrantCount", () => {
  it("counts grants, not rows, when a grant appears more than once", () => {
    expect(distinctGrantCount([due(1, 0), due(1, 1), due(2, 0)])).toBe(2);
  });

  it("is zero for an empty queue", () => {
    expect(distinctGrantCount([])).toBe(0);
  });
});

describe("fetchSponsorDueTerms", () => {
  const ADDR = "GCTZVSPMIYEA4X2Z6UP5IPIO2HBIZWHLV37OUDBV32YUCP64JNIPBCPO";

  it("intersects the sponsor's grants with the global queue", async () => {
    const result = await fetchSponsorDueTerms(ADDR, {
      grants: async () => [grant(1), grant(2)],
      dueGrants: async () => [due(2), due(3)],
    });
    expect(result).toEqual([due(2)]);
  });

  it("filters the sponsor's grants by the connected address", async () => {
    let seen: string | undefined;
    await fetchSponsorDueTerms(ADDR, {
      grants: async (filters) => {
        seen = filters?.sponsor;
        return [];
      },
      dueGrants: async () => [],
    });
    expect(seen).toBe(ADDR);
  });

  it("returns an empty list when the sponsor has nothing due", async () => {
    const result = await fetchSponsorDueTerms(ADDR, {
      grants: async () => [grant(1)],
      dueGrants: async () => [due(2), due(3)],
    });
    expect(result).toEqual([]);
  });
});
