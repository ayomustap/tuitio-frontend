"use client";

// Shared client-side list of grants belonging to whoever is connected. The
// backend already filters by sponsor or institution, so this only has to
// decide which filter to use and what to say when there is nothing to show.

import { useCallback, useEffect, useState } from "react";
import { api, type Grant, type Term } from "@/lib/api";
import { GRANT_STATUS_LABEL, TERM_STATUS_LABEL } from "@/lib/format";
import {
  cacheRoleGrants,
  getCachedRoleGrants,
} from "@/lib/offlineCache";
import { DisputeWindow } from "./DisputeWindow";
import { GrantLink } from "./GrantLink";
import { TokenAmount } from "./TokenAmount";
import { useTokenMetadata } from "./useTokenMetadata";
import { t } from "@/lib/i18n";

export interface GrantWithTerms {
  grant: Grant;
  terms: Term[];
}

/**
 * Loads grants for the connected sponsor or institution, including terms.
 *
 * @param role - Which API filter to apply.
 * @param address - Connected wallet address; no request runs when null.
 * @returns `{ rows, error, reload }` where `rows` is null until loaded.
 */
export function useRoleGrants(role: "sponsor" | "institution", address: string | null) {
  const [rows, setRows] = useState<GrantWithTerms[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!address) return;
    const offline =
      typeof navigator !== "undefined" && navigator.onLine === false;
    if (offline) {
      const cached = getCachedRoleGrants(role, address);
      if (cached) {
        setRows(cached);
        setError(null);
        return;
      }
    }
    try {
      const grants = await api.grants(
        role === "sponsor" ? { sponsor: address } : { institution: address },
      );
      const withTerms = await Promise.all(
        grants.map(async (grant) => ({
          grant,
          terms: await api.terms(grant.grant_id).catch(() => [] as Term[]),
        })),
      );
      cacheRoleGrants(role, address, withTerms);
      setRows(withTerms);
      setError(null);
    } catch {
      const cached = getCachedRoleGrants(role, address);
      if (cached) {
        setRows(cached);
        setError(null);
        return;
      }
      setError(
        offline
          ? "You are offline and no cached grants are available yet."
          : "Could not load grants from the API.",
      );
    }
  }, [role, address]);

  // Scheduled rather than awaited inline: the first state update must not be
  // synchronous with the effect or React warns about cascading renders.
  useEffect(() => {
    if (!address) return;
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load, address]);

  // Reload when connectivity returns or queued reads finish syncing so an
  // offline cached view upgrades itself to fresh data.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => void load();
    const onSync = () => void load();
    window.addEventListener("online", onOnline);
    window.addEventListener("tuitio:sync", onSync);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("tuitio:sync", onSync);
    };
  }, [load]);

  return { rows, error, reload: load };
}

/**
 * Card for one grant belonging to the connected sponsor or institution.
 *
 * @param props.row - Grant and its terms.
 * @param props.highlight - Optional predicate marking terms that need attention.
 * @remarks Uses a `<dl>` for fields; highlighted terms are listed in text.
 */
export function GrantCard({
  row,
  highlight,
}: {
  row: GrantWithTerms;
  /// Term state worth drawing attention to for this role.
  highlight?: (t: Term) => boolean;
}) {
  const { grant, terms } = row;
  const current = terms[grant.next_term];
  const token = useTokenMetadata(grant.token);

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <GrantLink grantId={grant.grant_id} className="font-medium hover:underline">
          Grant #{grant.grant_id}
        </GrantLink>
        <div className="flex items-center gap-2">
          {current?.status === "attested" && (
            <DisputeWindow releaseAfter={current.release_after} />
          )}
          <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300">
            {GRANT_STATUS_LABEL[grant.status] ?? grant.status}
          </span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-400 sm:grid-cols-4">
        <div>
          <dt>{t("common.perTerm")}</dt>
          <dd className="font-mono text-neutral-200">
            <TokenAmount amount={grant.term_amount} metadata={token} />
          </dd>
        </div>
        <div>
          <dt>{t("grant.settled")}</dt>
          <dd className="font-mono text-neutral-200">
            {grant.next_term}/{grant.terms_total}
          </dd>
        </div>
        <div>
          <dt>{t("common.inEscrow")}</dt>
          <dd className="font-mono text-neutral-200">
            <TokenAmount amount={grant.locked_amount} metadata={token} />
          </dd>
        </div>
        <div>
          <dt>{t("grant.nextTerm")}</dt>
          <dd className="text-neutral-200">
            {current ? TERM_STATUS_LABEL[current.status] ?? current.status : "—"}
          </dd>
        </div>
      </dl>

      {highlight && terms.some(highlight) && (
        <ul className="mt-3 space-y-1 border-t border-neutral-800 pt-3 text-xs">
          {terms.filter(highlight).map((term) => (
            <li key={term.term_index} className="text-amber-300">
              {t("grant.needsAttention", { term: term.term_index })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
