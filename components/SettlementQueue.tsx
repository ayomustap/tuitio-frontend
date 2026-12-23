import type { DueTerm } from "@/lib/api";
import { formatTimestamp, shortAddress } from "@/lib/format";
import { getTokenMetadata } from "@/lib/token";
import { SweepDueButton } from "./SweepDueButton";
import { EmptyState } from "./EmptyState";
import { CopyButton } from "./CopyButton";
import { GrantLink } from "./GrantLink";
import { TokenAmount } from "./TokenAmount";

// The settlement queue: every grant whose current term is releasable right now.
// The backend derives this with the same rule as the contract's `settleable`
// view (active grant · current term attested · dispute window elapsed ·
// institution still verified), so a row here is money that is owed and that
// anyone may release permissionlessly with `sweep`.
/**
 * Lists grants whose current term is due and mounts {@link SweepDueButton}.
 *
 * @param props.due - Due terms from `api.dueGrants()`.
 * @remarks Uses a semantic list and labelled copy buttons.
 */
export async function SettlementQueue({ due }: { due: DueTerm[] }) {
  const dueGrantIds = due.map((d) => d.grant_id);

  // Resolve token metadata once per row (memoised per contract within the
  // request, so grants sharing a token cost a single read).
  const rows = await Promise.all(
    due.map(async (d) => ({
      due: d,
      token: await getTokenMetadata(d.token),
    })),
  );

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium">Ready to settle</h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-400">
            These terms have been attested and their dispute windows have closed,
            so the escrowed funds are owed to the institution. Anyone can release
            them — settling is permissionless.
          </p>
        </div>
        <SweepDueButton initialDueGrantIds={dueGrantIds} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon="⏳"
          title="Nothing is due right now"
          description="A term appears here once an institution has attested it and the sponsor's dispute window has closed. When one does, anyone can release the funds."
        />
      ) : (
        <ul className="space-y-2">
          {rows.map(({ due: d, token }) => (
            <li
              key={`${d.grant_id}-${d.term_index}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                <GrantLink
                  grantId={d.grant_id}
                  className="font-medium text-neutral-100 underline-offset-2 hover:underline"
                >
                  Grant #{d.grant_id}
                </GrantLink>
                <span className="text-neutral-400">term {d.term_index + 1}</span>
                <span className="text-neutral-500">·</span>
                <span className="inline-flex items-center gap-1 text-neutral-400">
                  to{" "}
                  <span className="font-mono text-neutral-300">
                    {shortAddress(d.institution)}
                  </span>
                  <CopyButton value={d.institution} label="Copy institution address" />
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="font-mono text-emerald-300">
                  <TokenAmount amount={d.term_amount} metadata={token} />
                </span>
                <span className="text-xs text-neutral-500">
                  window closed {formatTimestamp(d.release_after)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
