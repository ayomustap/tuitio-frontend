import type { Grant } from "@/lib/api";
import { grantProgress } from "@/lib/grant";
import { formatTokenAmount, type TokenMetadata } from "@/lib/token";

/**
 * An at-a-glance bar of released versus still-locked funds for a grant.
 *
 * Presentational and dependency-light: all arithmetic lives in
 * `grantProgress` (see lib/grant.ts) so this only maps the derived numbers to
 * markup. The bar is an accessible `progressbar` — screen readers announce the
 * released percentage and the amounts behind it — and its colours are the same
 * emerald/neutral tokens the rest of the dark UI uses.
 */
export function GrantProgress({
  grant,
  token,
  className = "",
}: {
  grant: Pick<Grant, "term_amount" | "terms_total" | "next_term" | "locked_amount">;
  token: Pick<TokenMetadata, "decimals" | "symbol">;
  className?: string;
}) {
  const { released, locked, releasedPercent, termsSettled, termsTotal } =
    grantProgress(grant);

  const releasedLabel = formatTokenAmount(released, token);
  const lockedLabel = formatTokenAmount(locked, token);

  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between text-xs text-neutral-400">
        <span>
          {termsSettled}/{termsTotal} terms released
        </span>
        <span className="tabular-nums">{releasedPercent}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={releasedPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${releasedLabel} released of ${formatTokenAmount(
          released + locked,
          token,
        )}; ${lockedLabel} still locked in escrow`}
        className="h-2 w-full overflow-hidden rounded-full bg-neutral-800"
      >
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width]"
          style={{ width: `${releasedPercent}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-xs">
        <span className="text-emerald-300">{releasedLabel} released</span>
        <span className="text-neutral-400">{lockedLabel} locked</span>
      </div>
    </div>
  );
}
