"use client";

import { useState } from "react";
import { useWallet } from "./WalletProvider";
import { FreighterEmptyState } from "./FreighterEmptyState";
import { EmptyState } from "./EmptyState";
import { GrantCard, useRoleGrants } from "./RoleGrants";
import { SearchInput } from "./SearchInput";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { grantMatches } from "@/lib/search";
import { fallbackTokenMetadata, formatTokenTotals } from "@/lib/token";
import { t } from "@/lib/i18n";
import { shortAddress, TERM_STATUS_LABEL } from "@/lib/format";

/**
 * Sponsor portfolio with totals, open claims, search, and dispute countdowns.
 *
 * @remarks Search is debounced by 300 ms; empty states are plain text.
 */
export function SponsorPortfolio() {
  const { address, connect, connecting } = useWallet();
  const { rows, error } = useRoleGrants("sponsor", address);
  const metadataByToken = useTokenMetadataMap(
    (rows ?? []).map((r) => r.grant.token),
  );
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);

  if (!address) {
    return (
      <FreighterEmptyState />
    );
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (rows === null) return <p className="text-sm text-neutral-400">{t("common.loading")}</p>;

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="💸"
        title="You haven't funded any grants yet"
        description="When you fund a student's tuition into escrow it shows up here, along with the dispute window on every attested term."
        actions={[
          { href: "/sponsor", label: "Fund your first grant" },
          { href: "/institutions", label: "Find an institution", variant: "secondary" },
        ]}
      />
    );
  }

  const committedItems = rows.map((r) => ({
    token: r.grant.token,
    amount: r.grant.term_amount * r.grant.terms_total,
  }));
  const escrowedItems = rows.map((r) => ({
    token: r.grant.token,
    amount: r.grant.locked_amount,
  }));
  // A term the institution has claimed but that has not yet released is the
  // only thing a sponsor can still act on.
  const openClaims = rows.filter(
    (r) => r.terms[r.grant.next_term]?.status === "attested",
  ).length;

  const visibleRows = rows.filter((r) => grantMatches(r.grant, debouncedQuery));

  // Build CSV rows: one row per term with grant id, student, institution,
  // amount (token units), status, attested/released timestamps, tx hash.
  const csvRows = visibleRows.map((row) => {
    const grant = row.grant;
    const terms = row.terms;
    const token = metadataByToken.get(grant.token) ?? fallbackTokenMetadata();
    const decimals = token.decimals ?? 7;
    const formatAmount = (raw: number) =>
      `${(raw / Math.pow(10, decimals)).toFixed(decimals)} ${token.symbol ?? "XLM"}`;

    // Find the current term (next_term) and its status.
    const currentTerm = terms[grant.next_term];
    const status = currentTerm
      ? TERM_STATUS_LABEL[currentTerm.status] ?? currentTerm.status
      : "—";

    // Timestamps come from the current term: when the institution attested it
    // and when its dispute window closes (i.e. release becomes possible). The
    // read model does not carry a per-grant settlement tx hash.
    const attestedAt =
      currentTerm && currentTerm.attested_at > 0
        ? new Date(currentTerm.attested_at * 1000).toISOString()
        : "";
    const windowCloses =
      currentTerm && currentTerm.release_after > 0
        ? new Date(currentTerm.release_after * 1000).toISOString()
        : "";

    return [
      grant.grant_id,
      shortAddress(grant.beneficiary, 8),
      shortAddress(grant.institution, 8),
      formatAmount(grant.term_amount),
      status,
      attestedAt,
      windowCloses,
    ];
  });

  const downloadCsv = () => {
    if (csvRows.length === 0) return;
    // CSV with header row
    const header = [
      "Grant ID",
      "Student",
      "Institution",
      "Amount",
      "Status",
      "Attested (ISO-8601)",
      "Release window closes (ISO-8601)",
    ];
    const csvString = [header, ...csvRows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    // Trigger download
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `grant-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t("common.grants")} value={String(rows.length)} />
        <Stat
          label={t("common.totalCommitted")}
          value={formatTokenTotals(committedItems, metadataByToken)}
        />
        <Stat
          label={t("common.stillInEscrow")}
          value={formatTokenTotals(escrowedItems, metadataByToken)}
        />
        <Stat label={t("portfolio.openClaims")} value={String(openClaims)} />
      </div>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={t("portfolio.searchPlaceholder")}
        label={t("portfolio.searchLabel")}
      />

      <div className="space-y-3">
        {visibleRows.length === 0 ? (
          <p className="text-sm text-neutral-400">
            {t("portfolio.noMatch", { query: debouncedQuery.trim() })}
          </p>
        ) : (
          visibleRows.map((row) => (
            <GrantCard
              key={row.grant.grant_id}
              row={row}
              highlight={(term) => term.status === "attested" || term.status === "disputed"}
            />
          ))
        )}
      </div>

      {/* CSV download button */}
      {rows.length > 0 && (
        <button
          onClick={downloadCsv}
          className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          Download CSV
        </button>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3">
      <div className="font-mono text-sm">{value}</div>
      <div className="mt-1 text-xs text-neutral-400">{label}</div>
    </div>
  );
}
