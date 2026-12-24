"use client";

// Role-aware view for a registered institution: what it is owed, what it can
// attest right now, and what is waiting on the sponsor or the admin.
import { FreighterEmptyState } from "./FreighterEmptyState";
import { ConfirmModal } from "./ConfirmModal";

import { useEffect, useRef, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { EmptyState } from "./EmptyState";
import { GrantCard, useRoleGrants } from "./RoleGrants";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { escrowClient, registryClient } from "@/lib/contracts";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import { createTxGate } from "@/lib/txGuard";
import { fallbackTokenMetadata, formatTokenTotals } from "@/lib/token";
import { t, tCode, tRich } from "@/lib/i18n";
import { CopyButton } from "./CopyButton";
import { TokenAmount } from "./TokenAmount";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

/**
 * Role-aware dashboard for a registered institution.
 *
 * Shows verification status, payout address, owed totals, attestable terms,
 * and all grants naming the connected wallet's institution.
 *
 * @remarks Status text accompanies colour; buttons show pending state.
 */
export function InstitutionDashboard() {
  const { address, connect, connecting, wrongNetwork } = useWallet();
  const online = useOnlineStatus();
  const { rows, error, reload } = useRoleGrants("institution", address);
  const metadataByToken = useTokenMetadataMap(
    (rows ?? []).map((r) => r.grant.token),
  );
  // null while unknown, false once we know the wallet is not registered.
  const [me, setMe] = useState<Institution | null>(null);
  const [registered, setRegistered] = useState<boolean | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const gate = useRef(createTxGate());

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    api
      .institution(address)
      .then((i) => {
        if (cancelled) return;
        setMe(i);
        setRegistered(true);
      })
      .catch(() => {
        if (cancelled) return;
        setMe(null);
        // A network failure while offline is not a verdict that the wallet is
        // unregistered — keep any cached grants visible in read-only mode.
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          setRegistered(true);
        } else {
          setRegistered(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  if (!address) {
    return <FreighterEmptyState />;
  }

  if (wrongNetwork) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-6">
        <p className="text-amber-300 font-medium">
          Wrong network — please switch Freighter to &ldquo;Test SDF Network&rdquo;
        </p>
        <p className="mt-2 text-neutral-400">
          This app only works on the Stellar testnet. Open Freighter, go to
          Settings, and select &ldquo;Test SDF Network&rdquo;. Write actions are disabled
          until you switch.
        </p>
      </div>
    );
  }

  if (registered === false) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-6 text-sm">
        <p className="text-amber-300">{t("institution.unregistered")}</p>
        <p className="mt-2 text-neutral-400">
          {t("institution.unregisteredHint")}
        </p>
      </div>
    );
  }

  async function updatePayout(newPayout: string) {
    if (!address) return;
    setActionError(null);
    setTxHash(null);
    try {
      // The payout address lives on the registry contract, not the escrow.
      const client = await registryClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );
      const tx = await client.update_payout({
        institution: address,
        new_payout: newPayout,
      });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Transaction failed or was declined.",
      );
    } finally {
      setPending(null);
    }
  }

  async function attest(grantId: number, termIndex: number) {
    if (!address) return;
    if (!gate.current.tryAcquire()) return;
    const key = `${grantId}:${termIndex}`;
    setPending(key);
    setActionError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Attest term",
        text: `Attest term ${termIndex} for grant #${grantId}? The student has completed the term and the funds will release to your registered payout address after the sponsor's dispute window closes.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.attest_term({ grant_id: grantId, term_index: termIndex });
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null || me?.status !== "verified",
      });
      setPending(null);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : t("tx.failedOrDeclined"),
      );
    } finally {
      gate.current.release();
      setPending(null);
    }
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (rows === null) return <p className="text-sm text-neutral-400">{t("common.loading")}</p>;

  const attestable = rows.filter(
    (r) => r.grant.status === "active" && r.terms[r.grant.next_term]?.status === "pending",
  );
  const owedItems = rows.map((r) => ({
    token: r.grant.token,
    amount: r.grant.locked_amount,
  }));
  const fallbackToken = fallbackTokenMetadata();

  return (
    <div className="space-y-6">
      {!online && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          Offline — showing cached grants in read-only mode. Attestation is disabled
          until connectivity returns.
        </p>
      )}
      {me && (
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{me.name}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                me.status === "verified"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : me.status === "suspended"
                    ? "bg-red-500/15 text-red-300"
                    : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {tCode("institutionStatus", me.status)}
            </span>
          </div>
          <p className="mt-2 inline-flex flex-wrap items-center gap-1 text-xs text-neutral-400">
            {tRich("institution.paidTo", {
              payout: (
                <>
                  <span className="font-mono text-neutral-300">{me.payout}</span>
                  <CopyButton value={me.payout} label="Copy payout address" />
                </>
              ),
            })}
          </p>
          {me.status !== "verified" && (
            <p className="mt-2 text-xs text-amber-300">
              {t("institution.unverifiedHint")}
            </p>
          )}
        {me.status === "verified" && (
          <div className="mt-4 p-4 rounded-lg border border-neutral-700 bg-neutral-900/50">
            <h3 className="font-medium text-sm mb-3">Update payout address</h3>
            <p className="text-xs text-neutral-400 mb-3">
              Future grants will pay out to this address. Enter a new G-address
              (starting with G) to update the institution&apos;s payout.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.currentTarget.elements.namedItem(
                  "newPayout",
                ) as HTMLInputElement;
                const newPayout = input.value.trim();
                if (newPayout && /^G[A-Za-z0-9]{56}$/.test(newPayout)) {
                  updatePayout(newPayout);
                  input.value = "";
                } else {
                  setActionError("Invalid G-address format.");
                }
              }}
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  name="newPayout"
                  placeholder="G-address..."
                  required
                  className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm text-neutral-100 focus-visible:ring-2 focus-visible:ring-emerald-500 "
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50"
                >
                  Update
                </button>
              </div>
              {actionError && (
                <p className="mt-2 text-sm text-red-400">{actionError}</p>
              )}
            </form>
          </div>
        )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label={t("institution.grantsNamingYou")} value={String(rows.length)} />
        <Stat label={t("institution.attestable")} value={String(attestable.length)} />
        <Stat
          label={t("institution.owed")}
          value={formatTokenTotals(owedItems, metadataByToken, fallbackToken)}
        />
      </div>

      {attestable.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">{t("institution.awaiting")}</h2>
          {attestable.map((r) => {
            const term = r.terms[r.grant.next_term];
            const key = `${r.grant.grant_id}:${term.term_index}`;
            const grantToken = metadataByToken.get(r.grant.token) ?? fallbackToken;
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
              >
                <div className="text-sm">
                  <div className="font-medium">
                    {t("common.grantTerm", { grant: r.grant.grant_id, term: term.term_index })}
                  </div>
                  <div className="text-xs text-neutral-400">
                    {tRich("institution.releases", {
                      amount: <TokenAmount amount={r.grant.term_amount} metadata={grantToken} />,
                    })}
                  </div>
                </div>
                <button
                  onClick={() => attest(r.grant.grant_id, term.term_index)}
                  disabled={pending !== null || me?.status !== "verified" || wrongNetwork || !online}
                  aria-busy={pending === key}
                  className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-40"
                >
                  {pending === key ? t("wallet.confirm") : t("institution.attest")}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const refreshed = await api.grants({ institution: address });
            // Any grant advancing or its term leaving "pending" means the
            // attestation has been indexed.
            return refreshed.some((g) => {
              const before = rows.find((r) => r.grant.grant_id === g.grant_id);
              return before && g.next_term !== before.grant.next_term;
            }) || (await anyTermAttested(address));
          }}
          onIndexed={reload}
        />
      )}
      {actionError &&
        <p role="alert" className="text-sm text-red-400">{actionError}</p>}
      <TxStatusLive
        message={
          pending !== null
            ? "Transaction in progress. Confirm in Freighter."
            : actionError
              ? `Transaction failed: ${actionError}`
              : null
        }
      />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">{t("institution.allGrants")}</h2>
        {rows.length === 0 ? (
          <EmptyState
            icon="📋"
            title="No grants name your institution yet"
            description="Once a sponsor funds a grant for one of your students, it appears here with the terms awaiting your attestation. Verified institutions can be named in new grants."
            actions={[{ href: "/institutions", label: "View the institution registry" }]}
          />
        ) : (
          rows.map((row) => <GrantCard key={row.grant.grant_id} row={row} />)
        )}
      </section>
    </div>
  );
}

/// True once any term of this institution's grants is attested, which is how
/// the indexer reflects a fresh attestation.
async function anyTermAttested(address: string): Promise<boolean> {
  const grants = await api.grants({ institution: address });
  for (const g of grants) {
    const terms = await api.terms(g.grant_id).catch(() => []);
    if (terms.some((t) => t.status === "attested")) return true;
  }
  return false;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3">
      <div className="font-mono text-sm">{value}</div>
      <div className="mt-1 text-xs text-neutral-400">{label}</div>
    </div>
  );
}
