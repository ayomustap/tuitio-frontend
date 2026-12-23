import type { Grant } from "@/lib/api";
import type { TokenMetadata } from "@/lib/token";
import { GRANT_STATUS_LABEL, shortAddress } from "@/lib/format";
import { CopyButton } from "./CopyButton";
import { GrantLink } from "./GrantLink";
import { TokenAmount } from "./TokenAmount";

// Presentational grant row shared by the server-rendered dashboard row and the
// client grants list. Token metadata is passed in (resolved on the server by
// GrantRow, or by the useTokenMetadata hook in client lists) so every amount
// renders with the same symbol, decimals and logo. GrantLink prefetches the
// detail route and data on hover/focus/touch (#143).
/**
 * Presentational grant row shared by server and client lists.
 *
 * @param props.grant - Grant record.
 * @param props.token - Token symbol and decimals used to format amounts.
 * @remarks Uses a `<dl>` for labelled fields; copy button is labelled for sponsors.
 */
export function GrantRowView({
  grant,
  token,
}: {
  grant: Grant;
  token: Pick<TokenMetadata, "symbol" | "decimals">;
}) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 transition hover:border-neutral-600">
      <div className="flex items-center justify-between">
        <GrantLink grantId={grant.grant_id} className="font-medium hover:underline">
          Grant #{grant.grant_id}
        </GrantLink>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            grant.status === "active"
              ? "bg-emerald-500/15 text-emerald-300"
              : grant.status === "completed"
                ? "bg-sky-500/15 text-sky-300"
                : "bg-neutral-700 text-neutral-300"
          }`}
        >
          {GRANT_STATUS_LABEL[grant.status] ?? grant.status}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-neutral-400 sm:grid-cols-4">
        <div>
          <dt className="text-xs">Per term</dt>
          <dd className="font-mono text-neutral-200">
            <TokenAmount amount={grant.term_amount} metadata={token} />
          </dd>
        </div>
        <div>
          <dt className="text-xs">Terms</dt>
          <dd className="font-mono text-neutral-200">
            {grant.next_term}/{grant.terms_total} settled
          </dd>
        </div>
        <div>
          <dt className="text-xs">Sponsor</dt>
          <dd className="inline-flex items-center gap-1 font-mono text-neutral-200">
            <span>{shortAddress(grant.sponsor)}</span>
            <CopyButton value={grant.sponsor} label="Copy sponsor address" />
          </dd>
        </div>
        <div>
          <dt className="text-xs">In escrow</dt>
          <dd className="font-mono text-neutral-200">
            <TokenAmount amount={grant.locked_amount} metadata={token} />
          </dd>
        </div>
      </dl>
    </div>
  );
}
