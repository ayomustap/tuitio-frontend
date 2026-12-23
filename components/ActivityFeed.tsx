"use client";

import type { Activity } from "@/lib/api";
import { shortAddress } from "@/lib/format";
import { env } from "@/lib/env";
import { CopyButton } from "./CopyButton";
import { TokenAmount } from "./TokenAmount";
import { useTokenMetadata } from "./useTokenMetadata";
import { VirtualList } from "./VirtualList";

const EVENT_LABEL: Record<string, string> = {
  institution_registered: "Institution registered",
  institution_verified: "Institution verified",
  institution_suspended: "Institution suspended",
  payout_updated: "Payout address rotated",
  grant_created: "Grant funded",
  term_attested: "Term attested",
  term_released: "Term released",
  term_disputed: "Term disputed",
  dispute_resolved: "Dispute resolved",
  term_refunded: "Term refunded",
  grant_cancelled: "Grant cancelled",
  grant_completed: "Grant completed",
};

function GrantCreatedAmount({ payload }: { payload: Record<string, unknown> }) {
  const tokenId =
    typeof payload.token === "string" && payload.token ? payload.token : env.tokenContract;
  const metadata = useTokenMetadata(tokenId);
  const amount = Number(payload.total_funded);
  if (!payload.total_funded || !Number.isFinite(amount)) return null;
  return (
    <span className="ml-1 font-mono text-neutral-300">
      <TokenAmount amount={amount} metadata={metadata} />
    </span>
  );
}

function describe(a: Activity): string {
  const p = a.payload as Record<string, string | number>;
  switch (a.event) {
    case "grant_created":
      return `Grant #${p.grant_id} funded for`;
    case "term_attested":
    case "term_released":
    case "term_disputed":
    case "dispute_resolved":
    case "term_refunded":
      return `Grant #${p.grant_id}, term ${p.term_index}`;
    case "institution_registered":
      return String(p.name ?? "");
    case "institution_verified":
    case "institution_suspended":
      return shortAddress(String(p.institution ?? ""), 6);
    default:
      return "";
  }
}

/**
 * Renders indexed protocol activity with human-readable event labels,
 * ledger numbers, and copyable transaction hashes.
 *
 * @param props.activity - Activity rows to render, normally newest first.
 * @remarks Uses a semantic list. Copy buttons are labelled "Copy transaction hash".
 */
export function ActivityFeed({ activity }: { activity: Activity[] }) {
  if (activity.length === 0) {
    return <p className="text-sm text-neutral-400">No activity indexed yet.</p>;
  }
  return (
    <VirtualList
      as="ul"
      items={activity}
      className="divide-y divide-neutral-800"
      estimateSize={72}
      maxHeight={560}
      getKey={(a, i) => `${a.ledger}-${a.tx_hash}-${i}`}
      renderItem={(a) => (
        <li className="py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">{EVENT_LABEL[a.event] ?? a.event}</span>
            <span className="inline-flex items-center gap-2 font-mono text-xs text-neutral-500">
              ledger {a.ledger}
              {a.tx_hash && (
                <>
                  <span>{shortAddress(a.tx_hash, 6)}</span>
                  <CopyButton value={a.tx_hash} label="Copy transaction hash" />
                </>
              )}
            </span>
          </div>
          <div className="text-xs text-neutral-400">
            {describe(a)}
            {a.event === "grant_created" && <GrantCreatedAmount payload={a.payload} />}
          </div>
        </li>
      )}
    />
  );
}
