/**
 * Presentational stat card with a value and caption.
 *
 * @param props.label - Caption shown under the value.
 * @param props.value - Main value, formatted as tabular numerals.
 */
export function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-neutral-400">{label}</div>
    </div>
  );
}
