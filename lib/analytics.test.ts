import { describe, it, expect } from "vitest";
import {
  ANALYTICS_SERIES,
  buildDailySeries,
  seriesPeak,
  sumSeries,
  toDateKey,
} from "./analytics";
import type { Activity } from "./api";

/** Minimal activity event fixture. */
function event(evt: string, seen_at: string): Pick<Activity, "event" | "seen_at"> {
  return { event: evt, seen_at };
}

const END = new Date("2026-01-10T12:00:00Z");

describe("toDateKey", () => {
  it("returns the UTC calendar day", () => {
    expect(toDateKey(new Date("2026-01-10T23:59:59Z"))).toBe("2026-01-10");
  });
});

describe("buildDailySeries", () => {
  it("produces a continuous, zero-filled range of the requested length ending on `end`", () => {
    const series = buildDailySeries([], { end: END, days: 5 });
    expect(series).toHaveLength(5);
    expect(series.map((d) => d.date)).toEqual([
      "2026-01-06",
      "2026-01-07",
      "2026-01-08",
      "2026-01-09",
      "2026-01-10",
    ]);
    expect(series.every((d) => d.released === 0 && d.disputed === 0 && d.refunded === 0)).toBe(
      true,
    );
  });

  it("buckets release, dispute, and refund events onto their UTC day", () => {
    const series = buildDailySeries(
      [
        event("term_released", "2026-01-09T08:00:00Z"),
        event("term_released", "2026-01-09T20:00:00Z"),
        event("term_disputed", "2026-01-10T01:00:00Z"),
        event("term_refunded", "2026-01-08T10:00:00Z"),
      ],
      { end: END, days: 5 },
    );
    const byDate = Object.fromEntries(series.map((d) => [d.date, d]));
    expect(byDate["2026-01-09"].released).toBe(2);
    expect(byDate["2026-01-10"].disputed).toBe(1);
    expect(byDate["2026-01-08"].refunded).toBe(1);
  });

  it("ignores unrelated events, unparseable timestamps, and days outside the window", () => {
    const series = buildDailySeries(
      [
        event("grant_created", "2026-01-09T08:00:00Z"), // not charted
        event("term_released", "not-a-date"), // unparseable
        event("term_released", "2026-01-01T08:00:00Z"), // before the window
      ],
      { end: END, days: 5 },
    );
    expect(sumSeries(series)).toEqual({ released: 0, disputed: 0, refunded: 0 });
  });

  it("defaults to a 30-day window", () => {
    expect(buildDailySeries([], { end: END })).toHaveLength(30);
  });
});

describe("sumSeries", () => {
  it("totals each series across the range", () => {
    const series = buildDailySeries(
      [
        event("term_released", "2026-01-09T08:00:00Z"),
        event("term_released", "2026-01-10T08:00:00Z"),
        event("term_disputed", "2026-01-10T08:00:00Z"),
      ],
      { end: END, days: 5 },
    );
    expect(sumSeries(series)).toEqual({ released: 2, disputed: 1, refunded: 0 });
  });
});

describe("seriesPeak", () => {
  it("returns the largest single-day count across all series", () => {
    const series = buildDailySeries(
      [
        event("term_released", "2026-01-09T08:00:00Z"),
        event("term_released", "2026-01-09T09:00:00Z"),
        event("term_released", "2026-01-09T10:00:00Z"),
        event("term_disputed", "2026-01-10T08:00:00Z"),
      ],
      { end: END, days: 5 },
    );
    expect(seriesPeak(series)).toBe(3);
  });

  it("is zero for an empty range", () => {
    expect(seriesPeak(buildDailySeries([], { end: END, days: 5 }))).toBe(0);
  });
});

describe("ANALYTICS_SERIES", () => {
  it("lists the three charted series", () => {
    expect([...ANALYTICS_SERIES]).toEqual(["released", "disputed", "refunded"]);
  });
});
