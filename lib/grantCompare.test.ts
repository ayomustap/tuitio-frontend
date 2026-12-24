import { describe, it, expect } from "vitest";
import { MAX_COMPARE, compareRows, toggleSelection } from "./grantCompare";
import type { Grant } from "./api";

const grant = (over: Partial<Grant> = {}): Grant => ({
  grant_id: 1,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENT",
  institution: "GINSTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  term_amount: 500,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 0,
  locked_amount: 1500,
  ...over,
});

describe("compareRows", () => {
  it("marks only the rows whose values differ", () => {
    const rows = compareRows([grant(), grant({ grant_id: 2, status: "completed", next_term: 4, locked_amount: 0 })]);
    const differs = Object.fromEntries(rows.map((r) => [r.key, r.differs]));
    expect(differs).toMatchObject({ status: true, progress: true, locked_amount: true, term_amount: false, sponsor: false });
  });

  it("reports progress as a percentage and survives zero terms", () => {
    const [a, b] = compareRows([grant({ next_term: 2, terms_total: 4 }), grant({ terms_total: 0 })]).find((r) => r.key === "progress")!.values;
    expect(a).toBe("2/4 terms (50%)");
    expect(b).toBe("—");
  });
});

describe("toggleSelection", () => {
  it("adds, removes and caps the selection", () => {
    expect(toggleSelection([1], 2)).toEqual([1, 2]);
    expect(toggleSelection([1, 2], 1)).toEqual([2]);
    const full = Array.from({ length: MAX_COMPARE }, (_, i) => i);
    expect(toggleSelection(full, 99)).toEqual(full);
  });
});
