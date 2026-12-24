import { api, load } from "@/lib/api";
import { buildDailySeries, sumSeries } from "@/lib/analytics";
import { StatCard } from "@/components/StatCard";
import { TimeSeriesChart } from "@/components/TimeSeriesChart";
import { RetryNotice } from "@/components/RetryNotice";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics — Tuitio",
  description:
    "Releases, disputes, and refunds over time across every grant on the network.",
};

const WINDOW_DAYS = 30;

export default async function AnalyticsPage() {
  // Pull the term lifecycle from the activity feed and fold it into a daily
  // series. A generous limit keeps the 30-day window well covered.
  const [statsResult, activityResult] = await Promise.all([
    load(() => api.stats()),
    load(() => api.activity(1000)),
  ]);

  // A 502 from the proxy is the backend being unreachable, not an empty
  // network — show a retryable notice instead of a chart full of zeros that
  // would read as "nothing has ever happened".
  if (!activityResult.ok && activityResult.unavailable) {
    return (
      <div className="space-y-6">
        <Header />
        <RetryNotice message="The backend proxy returned a 502, so the activity history couldn’t load. Try again once the backend is warm." />
      </div>
    );
  }

  const activity = activityResult.ok ? activityResult.data : [];
  const stats = statsResult.ok ? statsResult.data : null;
  const series = buildDailySeries(activity, { days: WINDOW_DAYS });
  const windowTotals = sumSeries(series);
  const hasEvents =
    windowTotals.released + windowTotals.disputed + windowTotals.refunded > 0;

  return (
    <div className="space-y-8">
      <Header />

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Terms released (all time)" value={stats?.terms_released ?? "—"} />
        <StatCard label="Terms disputed (all time)" value={stats?.terms_disputed ?? "—"} />
        <StatCard label="Terms refunded (all time)" value={stats?.terms_refunded ?? "—"} />
        <StatCard label={`Releases (last ${WINDOW_DAYS}d)`} value={windowTotals.released} />
      </section>

      <section className="space-y-4 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 sm:p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-medium">Last {WINDOW_DAYS} days</h2>
          <span className="text-xs text-neutral-500">per day</span>
        </div>
        <TimeSeriesChart series={series} />
        {!hasEvents && (
          <p className="text-sm text-neutral-400">
            No term releases, disputes, or refunds recorded in this window yet.
          </p>
        )}
      </section>
    </div>
  );
}

function Header() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
      <p className="mt-2 max-w-2xl text-sm text-neutral-400">
        How escrowed funds have moved over time — terms released to institutions,
        disputes raised by sponsors, and refunds returned — across every grant on
        the network.
      </p>
    </div>
  );
}
