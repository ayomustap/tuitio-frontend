import { describe, it, expect } from "vitest";
import type { Grant } from "./api";
import {
  NAV_ITEMS,
  visibleNavItems,
  deriveRoles,
  detectRoles,
  type Role,
} from "./nav";

const roles = (...r: Role[]) => new Set<Role>(r);
const labels = (items: { label: string }[]) => items.map((i) => i.label);

// A minimal grant; only the identity matters for role detection, so the fields
// are filler that satisfies the type.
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

describe("visibleNavItems", () => {
  it("shows the whole menu before a wallet connects", () => {
    expect(visibleNavItems(null)).toEqual([...NAV_ITEMS]);
  });

  it("shows only baseline links for a connected wallet with no role", () => {
    expect(labels(visibleNavItems(roles()))).toEqual([
      "Dashboard",
      "Analytics",
      "Institutions",
      "Fund a grant",
      "Help",
    ]);
  });

  it("adds the sponsor links for a sponsor", () => {
    expect(labels(visibleNavItems(roles("sponsor")))).toEqual([
      "Dashboard",
      "Analytics",
      "Institutions",
      "Fund a grant",
      "My grants",
      "Help",
    ]);
  });

  it("adds the institution link for an institution", () => {
    expect(labels(visibleNavItems(roles("institution")))).toContain("Institution");
    expect(labels(visibleNavItems(roles("institution")))).not.toContain("My grants");
  });

  it("adds the disputes link only for an admin", () => {
    expect(labels(visibleNavItems(roles("admin")))).toContain("Disputes");
    expect(labels(visibleNavItems(roles()))).not.toContain("Disputes");
  });

  it("unions links for a wallet that holds several roles", () => {
    const seen = labels(visibleNavItems(roles("sponsor", "institution", "admin")));
    expect(seen).toEqual([
      "Dashboard",
      "Analytics",
      "Institutions",
      "Fund a grant",
      "My grants",
      "Institution",
      "Disputes",
      "Help",
    ]);
  });

  it("preserves the declared order regardless of role set", () => {
    const seen = visibleNavItems(roles("admin", "sponsor"));
    const order = NAV_ITEMS.filter((i) => seen.includes(i));
    expect(seen).toEqual(order);
  });
});

describe("deriveRoles", () => {
  it("is empty when nothing matches", () => {
    expect(deriveRoles({ isAdmin: false, isInstitution: false, sponsorGrantCount: 0 })).toEqual(
      new Set(),
    );
  });

  it("marks a wallet that has funded at least one grant a sponsor", () => {
    expect(
      deriveRoles({ isAdmin: false, isInstitution: false, sponsorGrantCount: 1 }),
    ).toEqual(roles("sponsor"));
  });

  it("does not mark a sponsor when the grant count is zero", () => {
    expect(
      deriveRoles({ isAdmin: false, isInstitution: true, sponsorGrantCount: 0 }),
    ).toEqual(roles("institution"));
  });

  it("combines every matching role", () => {
    expect(
      deriveRoles({ isAdmin: true, isInstitution: true, sponsorGrantCount: 3 }),
    ).toEqual(roles("sponsor", "institution", "admin"));
  });
});

describe("detectRoles", () => {
  const ADDR = "GCTZVSPMIYEA4X2Z6UP5IPIO2HBIZWHLV37OUDBV32YUCP64JNIPBCPO";

  it("detects a sponsor who has funded grants", async () => {
    const detected = await detectRoles(ADDR, {
      grants: async () => [grant(1), grant(2)],
      institution: async () => {
        throw new Error("not registered");
      },
    });
    expect(detected).toEqual(roles("sponsor"));
  });

  it("detects a registered institution", async () => {
    const detected = await detectRoles(ADDR, {
      grants: async () => [],
      institution: async () => ({ address: ADDR }),
    });
    expect(detected).toEqual(roles("institution"));
  });

  it("detects an admin through the injected check", async () => {
    const detected = await detectRoles(ADDR, {
      grants: async () => [],
      institution: async () => {
        throw new Error("not registered");
      },
      isAdmin: async () => true,
    });
    expect(detected).toEqual(roles("admin"));
  });

  it("passes the connected address through as the sponsor filter", async () => {
    let seen: string | undefined;
    await detectRoles(ADDR, {
      grants: async (filters) => {
        seen = filters?.sponsor;
        return [];
      },
      institution: async () => {
        throw new Error("not registered");
      },
    });
    expect(seen).toBe(ADDR);
  });

  it("fails closed to the empty set when every probe rejects", async () => {
    const detected = await detectRoles(ADDR, {
      grants: async () => {
        throw new Error("backend down");
      },
      institution: async () => {
        throw new Error("backend down");
      },
      isAdmin: async () => {
        throw new Error("rpc down");
      },
    });
    expect(detected).toEqual(new Set());
  });

  it("treats a wallet as non-admin when no admin check is supplied", async () => {
    const detected = await detectRoles(ADDR, {
      grants: async () => [grant(1)],
      institution: async () => {
        throw new Error("not registered");
      },
    });
    expect(detected).toEqual(roles("sponsor"));
  });
});
