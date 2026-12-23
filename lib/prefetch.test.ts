import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearPrefetchCache,
  getPrefetched,
  grantDetailKey,
  prefetchGrantDetail,
  prefetchQuery,
  setPrefetched,
} from "./prefetch";
import type { Grant, Institution, Term } from "./api";

const grant: Grant = {
  grant_id: 7,
  sponsor: "GSPONSOR",
  beneficiary: "GSTUDENT",
  institution: "GSCHOOL",
  token: "CTOKEN",
  term_amount: 10,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1,
  locked_amount: 30,
};
const terms: Term[] = [
  { grant_id: 7, term_index: 0, status: "released", attested_at: 1, release_after: 2 },
];
const institution: Institution = {
  address: "GSCHOOL",
  payout: "GPAYOUT",
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: 1,
};

beforeEach(() => {
  clearPrefetchCache();
});

describe("prefetch query cache (#143)", () => {
  it("deduplicates concurrent requests and reuses the cached value", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true });
    const [a, b] = await Promise.all([
      prefetchQuery("key", fetcher),
      prefetchQuery("key", fetcher),
    ]);
    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await prefetchQuery("key", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("expires cached entries after their TTL", () => {
    setPrefetched("k", "value", 100, 1000);
    expect(getPrefetched("k", 1099)).toBe("value");
    expect(getPrefetched("k", 1100)).toBeUndefined();
  });

  it("does not keep a failed request in flight forever", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("recovered");
    await expect(prefetchQuery("retry-key", fetcher)).rejects.toThrow("boom");
    await expect(prefetchQuery("retry-key", fetcher)).resolves.toBe("recovered");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("prefetches the grant, its terms and its institution in one warm-up", async () => {
    const client = {
      grant: vi.fn().mockResolvedValue(grant),
      terms: vi.fn().mockResolvedValue(terms),
      institution: vi.fn().mockResolvedValue(institution),
    };
    const [a, b] = await Promise.all([
      prefetchGrantDetail(7, client),
      prefetchGrantDetail(7, client),
    ]);
    expect(a.grant.grant_id).toBe(7);
    expect(b.terms).toHaveLength(1);
    expect(a.institution?.name).toBe("Example University");
    expect(client.grant).toHaveBeenCalledTimes(1);
    expect(client.terms).toHaveBeenCalledWith(7);
    expect(client.institution).toHaveBeenCalledWith("GSCHOOL");
    expect(getPrefetched(grantDetailKey(7))).toEqual(a);
  });

  it("degrades missing terms or institution instead of rejecting the prefetch", async () => {
    const client = {
      grant: vi.fn().mockResolvedValue(grant),
      terms: vi.fn().mockRejectedValue(new Error("404")),
      institution: vi.fn().mockRejectedValue(new Error("404")),
    };
    await expect(prefetchGrantDetail(7, client)).resolves.toEqual({
      grant,
      terms: [],
      institution: null,
    });
  });
});
