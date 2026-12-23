// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cacheGrantDetail, cacheRoleGrants, clearOfflineCache, getCachedGrantDetail, getCachedRoleGrants, listCachedGrants, OFFLINE_CACHE_KEY } from "./offlineCache";
import type { Grant, Institution, Term } from "./api";

const grant = (id = 1): Grant => ({
  grant_id: id,
  sponsor: "GSPONSOR",
  beneficiary: "GSTUDENT",
  institution: "GSCHOOL",
  token: "CTOKEN",
  term_amount: 1_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_700_000_000,
  locked_amount: 3_000,
});

const terms = (id = 1): Term[] => [
  {
    grant_id: id,
    term_index: 0,
    status: "released",
    attested_at: 1_700_000_100,
    release_after: 1_700_000_200,
  },
];

const institution: Institution = {
  address: "GSCHOOL",
  payout: "GPAYOUT",
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: 1_700_000_000,
};

beforeEach(() => {
  clearOfflineCache();
});

afterEach(() => {
  clearOfflineCache();
});

describe("offline cache (#141)", () => {
  it("stores and retrieves viewed grant details", () => {
    cacheGrantDetail({ grant: grant(7), terms: terms(7), institution }, 1000);
    const cached = getCachedGrantDetail(7);
    expect(cached?.grant.grant_id).toBe(7);
    expect(cached?.terms).toHaveLength(1);
    expect(cached?.institution?.name).toBe("Example University");
    expect(cached?.cachedAt).toBe(1000);
  });

  it("lists cached grants newest-first", () => {
    cacheGrantDetail({ grant: grant(1), terms: terms(1), institution: null }, 100);
    cacheGrantDetail({ grant: grant(2), terms: terms(2), institution: null }, 300);
    cacheGrantDetail({ grant: grant(3), terms: terms(3), institution: null }, 200);
    expect(listCachedGrants().map((g) => g.grant.grant_id)).toEqual([2, 3, 1]);
  });

  it("updates an existing grant rather than duplicating it", () => {
    cacheGrantDetail({ grant: grant(5), terms: [], institution: null }, 100);
    cacheGrantDetail(
      { grant: { ...grant(5), status: "completed" }, terms: terms(5), institution },
      200,
    );
    const all = listCachedGrants();
    expect(all).toHaveLength(1);
    expect(all[0].grant.status).toBe("completed");
    expect(all[0].cachedAt).toBe(200);
  });

  it("caps the stored detail cache so storage stays bounded", () => {
    for (let i = 1; i <= 105; i++) {
      cacheGrantDetail({ grant: grant(i), terms: [], institution: null }, i);
    }
    const all = listCachedGrants();
    expect(all).toHaveLength(100);
    // Oldest (1..5) are evicted; newest (105) is kept.
    expect(all[0].grant.grant_id).toBe(105);
    expect(all.some((g) => g.grant.grant_id === 1)).toBe(false);
  });

  it("caches role grant lists per role and address", () => {
    cacheRoleGrants("sponsor", "GSPONSOR", [{ grant: grant(9), terms: terms(9) }], 50);
    expect(getCachedRoleGrants("sponsor", "GSPONSOR")?.[0].grant.grant_id).toBe(9);
    expect(getCachedRoleGrants("institution", "GSPONSOR")).toBeNull();
    expect(getCachedRoleGrants("sponsor", "GOTHER")).toBeNull();
  });

  it("recovers from corrupted storage instead of throwing", () => {
    window.localStorage.setItem(OFFLINE_CACHE_KEY, "{not json");
    expect(listCachedGrants()).toEqual([]);
    cacheGrantDetail({ grant: grant(4), terms: [], institution: null }, 10);
    expect(getCachedGrantDetail(4)?.grant.grant_id).toBe(4);
  });
});
