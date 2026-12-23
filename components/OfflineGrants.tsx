"use client";

// Read-only list of previously viewed grants, rendered by /offline (and usable
// anywhere) when the network is unavailable. There are no action buttons here:
// writes require a live connection and a Freighter signature.

import { useEffect, useState } from "react";
import type { CachedGrantDetail } from "@/lib/offlineCache";
import { listCachedGrants } from "@/lib/offlineCache";
import { GRANT_STATUS_LABEL, TERM_STATUS_LABEL, formatTimestamp, shortAddress } from "@/lib/format";
import { fallbackTokenMetadata } from "@/lib/token";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { TokenAmount } from "./TokenAmount";

export function OfflineGrants() {
  const [grants, setGrants] = useState<CachedGrantDetail[] | null>(null);

  useEffect(() => {
    const load = () => setGrants(listCachedGrants());
    const first = setTimeout(load, 0);
    window.addEventListener("tuitio:sync", load);
    window.addEventListener("storage", load);
    return () => {
      clearTimeout(first);
      window.removeEventListener("tuitio:sync", load);
      window.removeEventListener("storage", load);
    };
  }, []);

  const metadataByToken = useTokenMetadataMap(
    (grants ?? []).map((g) => g.grant.token),
  );
  const fallback = fallbackTokenMetadata();

  if (grants === null) {
    return <p className="text-sm text-neutral-400">Loading cached grants…</p>;
  }

  if (grants.length === 0) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6 text-sm text-neutral-400">
        No grants have been cached on this device yet. Visit a grant while
        online and it will be available here offline.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        Read-only offline copy — cached {formatTimestamp(Math.floor(grants[0].cachedAt / 1000))}.
        Reconnect to act on a grant.
      </p>
      {grants.map(({ grant, terms, institution, cachedAt }) => {
        const token = metadataByToken.get(grant.token) ?? fallback;
        return (
          <article
            key={grant.grant_id}
            className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-medium">Grant #{grant.grant_id}</h2>
              <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300">
                {GRANT_STATUS_LABEL[grant.status] ?? grant.status}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-400 sm:grid-cols-4">
              <div>
                <dt>Per term</dt>
                <dd className="font-mono text-neutral-200">
                  <TokenAmount amount={grant.term_amount} metadata={token} />
                </dd>
              </div>
              <div>
                <dt>Settled</dt>
                <dd className="font-mono text-neutral-200">
                  {grant.next_term}/{grant.terms_total}
                </dd>
              </div>
              <div>
                <dt>In escrow</dt>
                <dd className="font-mono text-neutral-200">
                  <TokenAmount amount={grant.locked_amount} metadata={token} />
                </dd>
              </div>
              <div>
                <dt>Institution</dt>
                <dd className="text-neutral-200">
                  {institution
                    ? `${institution.name} (${institution.country})`
                    : shortAddress(grant.institution)}
                </dd>
              </div>
            </dl>
            {terms.length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-neutral-800 pt-3 text-xs text-neutral-400">
                {terms.map((term) => (
                  <li key={term.term_index}>
                    Term {term.term_index}:{" "}
                    <span className="text-neutral-300">
                      {TERM_STATUS_LABEL[term.status] ?? term.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-neutral-500">
              Cached {formatTimestamp(Math.floor(cachedAt / 1000))}
            </p>
          </article>
        );
      })}
    </div>
  );
}
