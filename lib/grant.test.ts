import { describe, it, expect } from "vitest";
import { grantProgress } from "./grant";
import type { Grant } from "./api";

/** A grant fixture with sensible defaults, overridable per field. */
function makeGrant(partial: Partial<Grant> = {}): Grant {
  return {
    grant_id: 1,
    sponsor: "GSPONSOR",
    beneficiary: "GSTUDENT",
    institution: "GSCHOOL",
    token: "CTOKEN",
    term_amount: 100,
    terms_total: 4,
    next_term: 0,
    status: "active",
    created_at: 0,
    locked_amount: 0,
    ...partial,
  };
}

describe("grantProgress", () => {
  it("splits released and locked funds and reports the ratio", () => {
    // Two of four terms settled: 200 released, 200 still locked → half done.
    const p = grantProgress(makeGrant({ next_term: 2, locked_amount: 200 }));
    expect(p.released).toBe(200);
    expect(p.locked).toBe(200);
    expect(p.accounted).toBe(400);
    expect(p.releasedRatio).toBeCloseTo(0.5);
    expect(p.releasedPercent).toBe(50);
    expect(p.termsSettled).toBe(2);
    expect(p.termsTotal).toBe(4);
  });

  it("reports an empty bar when nothing has been released yet", () => {
    const p = grantProgress(makeGrant({ next_term: 0, locked_amount: 400 }));
    expect(p.released).toBe(0);
    expect(p.releasedRatio).toBe(0);
    expect(p.releasedPercent).toBe(0);
  });

  it("reports a full bar when all funds have left escrow", () => {
    const p = grantProgress(makeGrant({ next_term: 4, locked_amount: 0 }));
    expect(p.released).toBe(400);
    expect(p.locked).toBe(0);
    expect(p.releasedRatio).toBe(1);
    expect(p.releasedPercent).toBe(100);
  });

  it("clamps next_term above terms_total so the bar never exceeds full", () => {
    // Malformed data: more settled terms reported than exist.
    const p = grantProgress(makeGrant({ next_term: 9, terms_total: 4, locked_amount: 0 }));
    expect(p.termsSettled).toBe(4);
    expect(p.released).toBe(400);
    expect(p.releasedRatio).toBe(1);
  });

  it("treats negative amounts as zero rather than producing a negative ratio", () => {
    const p = grantProgress(
      makeGrant({ term_amount: -100, next_term: -2, locked_amount: -50 }),
    );
    expect(p.released).toBe(0);
    expect(p.locked).toBe(0);
    expect(p.accounted).toBe(0);
    expect(p.releasedRatio).toBe(0);
  });

  it("returns a zero ratio instead of NaN when no funds are accounted for", () => {
    const p = grantProgress(makeGrant({ next_term: 0, terms_total: 0, locked_amount: 0 }));
    expect(p.accounted).toBe(0);
    expect(p.releasedRatio).toBe(0);
    expect(Number.isNaN(p.releasedRatio)).toBe(false);
  });
});
