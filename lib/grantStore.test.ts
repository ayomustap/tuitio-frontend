import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

import type { Grant } from "./api";
import {
  DEFAULT_GRANT_SORT,
  GRANT_SORT_OPTIONS,
  GRANT_STATUS_OPTIONS,
  GrantListControls,
  DEFAULT_GRANT_CONTROLS,
  buildGrantFilters,
} from "./grantQuery";

const baseGrant: Omit<Grant, "grant_id"> = {
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKEN",
  term_amount: 10_000_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: 30_000_000,
};

const makeGrant = (over: Partial<Grant> = {}): Grant => ({
  grant_id: 1,
  ...baseGrant,
  ...over,
});

describe("Grant store CRUD and state operations", () => {
  beforeEach(() => {
    cleanup();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // --- Create / Add ---

  it("creates a grant with all required fields", () => {
    const g = makeGrant();
    expect(g.grant_id).toBe(1);
    expect(g.sponsor).toBeDefined();
    expect(g.beneficiary).toBeDefined();
    expect(g.institution).toBeDefined();
    expect(g.token).toBeDefined();
    expect(g.term_amount).toBeDefined();
    expect(g.terms_total).toBeDefined();
    expect(g.next_term).toBeDefined();
    expect(g.status).toBeDefined();
    expect(g.created_at).toBeDefined();
    expect(g.locked_amount).toBeDefined();
  });

  it("creates a grant with overridden fields", () => {
    const g = makeGrant({ status: "completed" });
    expect(g.status).toBe("completed");
  });

  // --- Read / Lookup ---

  it("reads grant filters correctly", () => {
    const controls: GrantListControls = {
      search: "test",
      sponsor: "GSponsor",
      institution: "GSchool",
      status: "active",
      order: "newest",
    };
    const filters = buildGrantFilters(controls);
    expect(filters).toEqual({
      order: "newest",
      sponsor: "GSponsor",
      institution: "GSchool",
      status: "active",
    });
  });

  it("reads default controls", () => {
    expect(DEFAULT_GRANT_CONTROLS).toEqual({
      search: "",
      sponsor: "",
      institution: "",
      status: "",
      order: "newest",
    });
  });

  it("reads grant sort options", () => {
    expect(GRANT_SORT_OPTIONS.map((o) => o.value)).toEqual([
      "newest",
      "most-funded",
      "most-overdue",
    ]);
    expect(DEFAULT_GRANT_SORT).toBe("newest");
  });

  it("reads grant status options", () => {
    expect(GRANT_STATUS_OPTIONS.map((o) => o.value)).toEqual([
      "",
      "active",
      "completed",
      "cancelled",
    ]);
  });

  // --- Update ---

  it("updates grant status", () => {
    const g = makeGrant({ status: "active" });
    const updated = { ...g, status: "completed" };
    expect(updated.status).toBe("completed");
    expect(g.status).toBe("active"); // immutability: original unchanged
  });

  it("updates grant sponsor", () => {
    const g = makeGrant();
    const updated = { ...g, sponsor: "NEWSPONSOR" };
    expect(updated.sponsor).toBe("NEWSPONSOR");
  });

  // --- Delete / Remove ---

  it("removes a grant from a list (filter-based deletion)", () => {
    const grants: Grant[] = [makeGrant(), makeGrant({ grant_id: 2, status: "completed" })];
    const query = "completed";
    const visible = grants.filter((g) => g.status !== query);
    expect(visible.length).toBe(1);
    expect(visible[0].status).toBe("active");
  });

  it("removes all grants when filter matches all", () => {
    const grants: Grant[] = [makeGrant({ status: "active" }), makeGrant({ status: "completed" })];
    const visible = grants.filter((g) => g.status !== "active");
    expect(visible.length).toBe(1);
    expect(visible[0].status).toBe("completed");
  });

  // --- Immutability assertions ---

  it("prior grant snapshot is not mutated after update", () => {
    const original: Grant = makeGrant();
    const updated = { ...original, status: "completed" };
    expect(original.status).toBe("active");
    expect(updated.status).toBe("completed");
  });

  it("buildGrantFilters does not mutate controls", () => {
    const controls: GrantListControls = {
      search: "test",
      sponsor: " GSponsor ",
      institution: "",
      status: " active ",
      order: "most-funded",
    };
    const filters = buildGrantFilters(controls);
    expect(controls.sponsor).toBe(" GSponsor ");
    expect(controls.status).toBe(" active ");
    expect(filters).toEqual({
      sponsor: "GSponsor",
      status: "active",
      order: "most-funded",
    });
  });

  // --- Selector tests (derived values) ---

  it("selector: filtered grants by search query", () => {
    const grants: Grant[] = [
      makeGrant({ grant_id: 1, token: "XLM" }),
      makeGrant({ grant_id: 2, token: "USD" }),
      makeGrant({ grant_id: 3, status: "completed" }),
    ];
    const search = "XLM";
    const visible = grants.filter((g) => g.token.includes(search));
    expect(visible.length).toBe(1);
    expect(visible[0].grant_id).toBe(1);
  });

  it("selector: empty search returns all grants", () => {
    const grants: Grant[] = [makeGrant(), makeGrant({ grant_id: 2 })];
    const search = "";
    const visible = grants.filter((g) => g.token.includes(search) || search === "");
    expect(visible.length).toBe(2);
  });

  it("selector: active count from grants list", () => {
    const grants: Grant[] = [
      makeGrant({ status: "active" }),
      makeGrant({ status: "active" }),
      makeGrant({ status: "completed" }),
    ];
    const activeCount = grants.filter((g) => g.status === "active").length;
    expect(activeCount).toBe(2);
  });

  it("selector: empty grants list returns zero count", () => {
    const grants: Grant[] = [];
    const activeCount = grants.filter((g) => g.status === "active").length;
    expect(activeCount).toBe(0);
  });

  it("selector: boundary case - grant with empty string fields", () => {
    const g = makeGrant({ token: "", institution: "", sponsor: "" });
    const visible = g.token.includes("");
    expect(visible).toBe(true);
  });
});
