"use client";

// A notice shown to a connected sponsor when one of their grants has a term in
// the settlement queue (attested and past its dispute window). Settling is
// permissionless, so this is informational: it points the sponsor at their
// portfolio to see which grant is about to release.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "./WalletProvider";
import { api, type DueTerm } from "@/lib/api";
import { fetchSponsorDueTerms, distinctGrantCount } from "@/lib/alerts";

export function SponsorSettlementAlert() {
  const { address } = useWallet();
  const [dueTerms, setDueTerms] = useState<DueTerm[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => {
      if (!address) {
        if (!cancelled) setDueTerms(null);
        return;
      }
      void fetchSponsorDueTerms(address, api).then(
        (terms) => {
          if (!cancelled) setDueTerms(terms);
        },
        () => {
          // Fail closed: a down backend simply shows no alert.
          if (!cancelled) setDueTerms([]);
        },
      );
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [address]);

  if (!address || !dueTerms || dueTerms.length === 0) return null;

  const grants = distinctGrantCount(dueTerms);
  const noun = grants === 1 ? "grant" : "grants";

  return (
    <Link
      href="/portfolio"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 transition hover:bg-emerald-500/15"
    >
      <span
        aria-hidden
        className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-xs font-semibold text-black"
      >
        {grants}
      </span>
      <span>
        {grants === 1 ? "One of your grants has" : `${grants} of your ${noun} have`} a
        term ready to release.
      </span>
      <span className="text-emerald-300/80 underline-offset-2 hover:underline">
        View your portfolio →
      </span>
    </Link>
  );
}
