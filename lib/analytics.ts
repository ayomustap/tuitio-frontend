// Pure, React-free aggregation for the analytics page. The backend exposes
// term lifecycle events through the activity feed; this folds those events into
// a daily time series of releases, disputes, and refunds that the chart renders.
// Keeping it here (rather than in the component) makes the bucketing logic —
// which is easy to get subtly wrong around time zones and empty ranges — unit
// testable on its own.

import type { Activity } from "./api";

export const ANALYTICS_SERIES = ["released", "disputed", "refunded"] as const;
export type AnalyticsSeries = (typeof ANALYTICS_SERIES)[number];

/** Activity event names that map onto a charted series. */
const EVENT_TO_SERIES: Record<string, AnalyticsSeries> = {
  term_released: "released",
  term_disputed: "disputed",
  term_refunded: "refunded",
};

export interface DailyCounts {
  /** UTC day, `YYYY-MM-DD`. */
  date: string;
  released: number;
  disputed: number;
  refunded: number;
}

export interface SeriesTotals {
  released: number;
  disputed: number;
  refunded: number;
}

/** UTC calendar-day key (`YYYY-MM-DD`) for a date. */
export function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Builds a continuous daily series of release/dispute/refund counts for the
 * `days` days ending on `end` (inclusive, UTC). Days with no events are present
 * with zero counts so the chart's x-axis is evenly spaced rather than skipping
 * quiet days. Events outside the window, with an unrecognised type, or with an
 * unparseable timestamp are ignored.
 */
export function buildDailySeries(
  activities: ReadonlyArray<Pick<Activity, "event" | "seen_at">>,
  opts: { end?: Date; days?: number } = {},
): DailyCounts[] {
  const days = opts.days && opts.days > 0 ? Math.floor(opts.days) : 30;
  const end = opts.end ?? new Date();

  const buckets: DailyCounts[] = [];
  const byKey = new Map<string, DailyCounts>();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(
      Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - i),
    );
    const bucket: DailyCounts = {
      date: toDateKey(day),
      released: 0,
      disputed: 0,
      refunded: 0,
    };
    buckets.push(bucket);
    byKey.set(bucket.date, bucket);
  }

  for (const activity of activities) {
    const series = EVENT_TO_SERIES[activity.event];
    if (!series) continue;
    const when = new Date(activity.seen_at);
    if (Number.isNaN(when.getTime())) continue;
    const bucket = byKey.get(toDateKey(when));
    if (bucket) bucket[series] += 1;
  }

  return buckets;
}

/** Sums each series across the whole range. */
export function sumSeries(series: ReadonlyArray<DailyCounts>): SeriesTotals {
  return series.reduce<SeriesTotals>(
    (acc, day) => {
      acc.released += day.released;
      acc.disputed += day.disputed;
      acc.refunded += day.refunded;
      return acc;
    },
    { released: 0, disputed: 0, refunded: 0 },
  );
}

/** The largest single-day count across all series — the chart's y-axis ceiling. */
export function seriesPeak(series: ReadonlyArray<DailyCounts>): number {
  let peak = 0;
  for (const day of series) {
    peak = Math.max(peak, day.released, day.disputed, day.refunded);
  }
  return peak;
}
