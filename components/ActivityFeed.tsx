"use client";

import type { Activity } from "@/lib/api";
import { shortAddress } from "@/lib/format";
import { t, tCode } from "@/lib/i18n";
import { env } from "@/lib/env";
import { CopyButton } from "./CopyButton";
import { TokenAmount } from "./TokenAmount";
import { useTokenMetadata } from "./useTokenMetadata";
import { VirtualList } from "./VirtualList";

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
      return t("activity.funded", { grant: p.grant_id, amount: p.total_funded });
    case "term_attested":
    case "term_released":
    case "term_disputed":
    case "dispute_resolved":
    case "term_refunded":
      return t("common.grantTerm", { grant: p.grant_id, term: p.term_index });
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
    return <p className="text-sm text-neutral-400">{t("activity.empty")}</p>;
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
            <span className="text-sm">{tCode("activity", a.event)}</span>
            <span className="inline-flex items-center gap-2 font-mono text-xs text-neutral-500">
              {t("activity.ledger", { ledger: a.ledger })}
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
