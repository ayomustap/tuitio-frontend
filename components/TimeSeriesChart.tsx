import type { AnalyticsSeries, DailyCounts } from "@/lib/analytics";
import { seriesPeak } from "@/lib/analytics";

// Series presentation. Colours echo the term-status palette used elsewhere
// (emerald = released, red = disputed, sky = refunded) and are chosen to carry
// enough contrast against the dark UI. They are not the only signal: the legend
// labels each line and a visually-hidden data table carries the exact numbers,
// so the chart does not rely on colour alone.
const SERIES_META: Record<AnalyticsSeries, { label: string; color: string }> = {
  released: { label: "Released", color: "#34d399" },
  disputed: { label: "Disputed", color: "#f87171" },
  refunded: { label: "Refunded", color: "#38bdf8" },
};

const SERIES_ORDER: AnalyticsSeries[] = ["released", "disputed", "refunded"];

// Fixed drawing surface; the SVG scales responsively to its container.
const WIDTH = 720;
const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 32 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

/** Rounds a peak up to a readable y-axis ceiling (min 1). */
function axisMax(peak: number): number {
  if (peak <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(peak));
  return Math.ceil(peak / pow) * pow;
}

function shortDate(key: string): string {
  // key is YYYY-MM-DD; render as "Jan 6" without constructing a local Date.
  const [, month, day] = key.split("-").map(Number);
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${months[(month ?? 1) - 1]} ${day}`;
}

/**
 * An accessible, dark-mode-aware line chart of releases, disputes, and refunds
 * over time. Structural strokes and labels use `currentColor` so the chart
 * inherits the surrounding text colour and renders correctly on the dark theme
 * (and any future light one). The `<svg>` is `role="img"` with a summary label,
 * and the exact per-day figures are exposed to assistive tech through a
 * visually-hidden table rather than left locked inside the drawing.
 */
export function TimeSeriesChart({
  series,
  caption = "Term releases, disputes, and refunds per day",
}: {
  series: DailyCounts[];
  caption?: string;
}) {
  const max = axisMax(seriesPeak(series));
  const n = series.length;

  const x = (i: number) => PAD.left + (n <= 1 ? PLOT_W / 2 : (PLOT_W * i) / (n - 1));
  const y = (value: number) => PAD.top + PLOT_H - (PLOT_H * value) / max;

  const linePoints = (key: AnalyticsSeries) =>
    series.map((d, i) => `${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ");

  const summary = SERIES_ORDER.map(
    (k) => `${series.reduce((s, d) => s + d[k], 0)} ${SERIES_META[k].label.toLowerCase()}`,
  ).join(", ");

  return (
    <figure className="space-y-3">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full text-neutral-600"
        role="img"
        aria-label={`${caption}. Totals over the period: ${summary}.`}
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Horizontal gridlines + y-axis ticks at 0, half, and max. */}
        {[0, 0.5, 1].map((frac) => {
          const value = Math.round(max * frac);
          const yy = y(value);
          return (
            <g key={frac}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={yy}
                y2={yy}
                stroke="currentColor"
                strokeOpacity={0.25}
                strokeWidth={1}
              />
              <text
                x={PAD.left - 6}
                y={yy + 3}
                textAnchor="end"
                className="fill-neutral-500"
                fontSize={10}
              >
                {value}
              </text>
            </g>
          );
        })}

        {/* x-axis date labels: first, middle, last. */}
        {n > 0 &&
          [0, Math.floor((n - 1) / 2), n - 1]
            .filter((i, idx, arr) => arr.indexOf(i) === idx)
            .map((i) => (
              <text
                key={i}
                x={x(i)}
                y={HEIGHT - 8}
                textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
                className="fill-neutral-500"
                fontSize={10}
              >
                {shortDate(series[i].date)}
              </text>
            ))}

        {/* One polyline per series. */}
        {SERIES_ORDER.map((key) => (
          <polyline
            key={key}
            points={linePoints(key)}
            fill="none"
            stroke={SERIES_META[key].color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </svg>

      <figcaption className="flex flex-wrap items-center gap-4 text-xs text-neutral-400">
        {SERIES_ORDER.map((key) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: SERIES_META[key].color }}
            />
            {SERIES_META[key].label}
          </span>
        ))}
      </figcaption>

      {/* Non-visual equivalent: the exact figures, for screen readers and as a
          data fallback if the SVG cannot be rendered. */}
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            {SERIES_ORDER.map((key) => (
              <th key={key} scope="col">
                {SERIES_META[key].label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map((d) => (
            <tr key={d.date}>
              <th scope="row">{d.date}</th>
              {SERIES_ORDER.map((key) => (
                <td key={key}>{d[key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
