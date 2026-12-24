"use client";

// Dispute resolution for whoever the escrow contract names as admin.
//
// Until now this was the one protocol action with no interface at all: a
// disputed term could only be resolved from the command line, which meant the
// frozen funds of a real dispute depended on someone with a terminal. The
// admin address is read from the contract itself rather than configured here,
// so the UI cannot disagree with what the contract will actually accept.

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { Modal } from "./Modal";
import { EmptyState } from "./EmptyState";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { escrowClient } from "@/lib/contracts";
import { walletErrorMessage } from "@/lib/walletErrors";
import { api, type Grant, type Term } from "@/lib/api";
import { env } from "@/lib/env";
import { createTxGate } from "@/lib/txGuard";
import { formatTimestamp, shortAddress } from "@/lib/format";
import { fallbackTokenMetadata, formatTokenAmount } from "@/lib/token";
import { FreighterEmptyState } from "./FreighterEmptyState";
import { t, tRich } from "@/lib/i18n";
import { validateAdminAction } from "@/lib/validation";
import { CopyButton } from "./CopyButton";
import { TokenAmount } from "./TokenAmount";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

interface Disputed {
  grant: Grant;
  term: Term;
}

/**
 * Dispute resolution panel for the escrow admin.
 *
 * Reads the admin address from the escrow contract, lists disputed terms,
 * and requires an inline confirmation before paying or refunding.
 *
 * @remarks Native buttons with visible text; confirmation states the action is final.
 */
export function AdminPanel() {
  const { address, connect, connecting } = useWallet();
  const online = useOnlineStatus();
  const [admin, setAdmin] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [disputed, setDisputed] = useState<Disputed[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const gate = useRef(createTxGate());
  const metadataByToken = useTokenMetadataMap(
    (disputed ?? []).map((d) => d.grant.token),
  );
  const fallbackToken = fallbackTokenMetadata();

  // The contract is the authority on who may resolve a dispute.
  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      try {
        const client = await escrowClient(
          address,
          freighterSigner(env.networkPassphrase, address),
        );
        const tx = await client.get_config();
        if (!cancelled) setAdmin(tx.result.admin);
      } catch {
        if (!cancelled) setAdminError(t("admin.configFailed"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address]);

  const loadDisputed = useCallback(async () => {
    try {
      const grants = await api.grants({ status: "active" });
      const rows: Disputed[] = [];
      for (const grant of grants) {
        const terms = await api.terms(grant.grant_id).catch(() => [] as Term[]);
        for (const term of terms) {
          if (term.status === "disputed") rows.push({ grant, term });
        }
      }
      setDisputed(rows);
    } catch {
      setDisputed([]);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadDisputed();
    }, 0);
    return () => clearTimeout(id);
  }, [loadDisputed]);

  async function resolve(grantId: number, termIndex: number, release: boolean) {
    if (!address) return;
    const check = validateAdminAction({ grantId, termIndex, release });
    if (!check.valid) {
      setActionError(Object.values(check.errors)[0] ?? "Invalid dispute action.");
      setConfirming(null);
      return;
    }
    if (!gate.current.tryAcquire()) return;
    const key = `${grantId}:${termIndex}:${release}`;
    setPending(key);
    setActionError(null);
    setTxHash(null);
    try {
      const client = await escrowClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );
      const tx = await client.resolve_dispute({
        grant_id: check.grantId,
        term_index: check.termIndex,
        release: check.release,
      });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
    } catch (e) {
      setActionError(walletErrorMessage(e, t("tx.failedOrDeclined")));
    } finally {
      gate.current.release();
      setPending(null);
      setConfirming(null);
    }
  }

  if (!address) {
    return <FreighterEmptyState />;
  }

  if (adminError) return <p className="text-sm text-red-400">{adminError}</p>;
  if (admin === null) return <p className="text-sm text-neutral-400">{t("admin.checking")}</p>;

  if (admin !== address) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6 text-sm">
        <p className="text-neutral-300">{t("admin.forbidden")}</p>
        <p className="mt-2 text-xs text-neutral-500">
          {tRich("admin.forbiddenHint", {
            admin: <span className="font-mono">{shortAddress(admin, 8)}</span>,
          })}
        </p>
      </div>
    );
  }

  if (disputed === null) return <p className="text-sm text-neutral-400">{t("admin.loading")}</p>;

  if (disputed.length === 0) {
    return (
      <EmptyState
        icon="✅"
        title="No disputes to resolve"
        description="When a sponsor objects to an attested term, the frozen term shows up here for you to pay the institution or refund the sponsor. Right now there is nothing to decide."
        actions={[{ href: "/", label: "Back to the dashboard", variant: "secondary" }]}
      />
    );
  }

  const confirmingEntry = confirming
    ? disputed.find(
        ({ grant, term }) => `${grant.grant_id}:${term.term_index}:true` === confirming,
      ) ??
      disputed.find(
        ({ grant, term }) => `${grant.grant_id}:${term.term_index}:false` === confirming,
      ) ??
      null
    : null;
  const confirmingRelease = confirming?.endsWith(":true") ?? false;
  const confirmingToken = confirmingEntry
    ? metadataByToken.get(confirmingEntry.grant.token) ?? fallbackToken
    : fallbackToken;
  const confirmingAmount = confirmingEntry
    ? formatTokenAmount(confirmingEntry.grant.term_amount, confirmingToken)
    : "";

  return (
    <div className="space-y-4">
      {!online && (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          Offline — dispute resolution is disabled until connectivity returns.
        </p>
      )}
      {disputed.map(({ grant, term }) => {
        const releaseKey = `${grant.grant_id}:${term.term_index}:true`;
        const refundKey = `${grant.grant_id}:${term.term_index}:false`;
        const busy = pending !== null || !online;
        const grantToken = metadataByToken.get(grant.token) ?? fallbackToken;
        const formattedAmount = formatTokenAmount(grant.term_amount, grantToken);
        return (
          <div
            key={`${grant.grant_id}-${term.term_index}`}
            className="rounded-lg border border-red-500/30 bg-red-500/5 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {t("common.grantTerm", { grant: grant.grant_id, term: term.term_index })}
              </span>
              <span className="font-mono text-sm">
                <TokenAmount amount={grant.term_amount} metadata={grantToken} />
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-neutral-400 sm:grid-cols-2">
              <div>
                <dt className="inline">{t("admin.sponsorLabel")} </dt>
                <dd className="inline-flex items-center gap-1 font-mono text-neutral-300">
                  {shortAddress(grant.sponsor, 6)}
                  <CopyButton value={grant.sponsor} label="Copy sponsor address" />
                </dd>
              </div>
              <div>
                <dt className="inline">{t("admin.institutionLabel")} </dt>
                <dd className="inline-flex items-center gap-1 font-mono text-neutral-300">
                  {shortAddress(grant.institution, 6)}
                  <CopyButton value={grant.institution} label="Copy institution address" />
                </dd>
              </div>
              <div>
                <dt className="inline">{t("admin.attestedLabel")} </dt>
                <dd className="inline text-neutral-300">
                  {formatTimestamp(term.attested_at)}
                </dd>
              </div>
            </dl>

            {confirming === releaseKey || confirming === refundKey ? (
              <div className="mt-4 rounded-md bg-neutral-900 p-3 text-xs">
                <p className="text-neutral-200">
                  {confirming === releaseKey
                    ? t("admin.confirmRelease", { amount: formattedAmount })
                    : t("admin.confirmRefund", { amount: formattedAmount })}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() =>
                      resolve(
                        grant.grant_id,
                        term.term_index,
                        confirming === releaseKey,
                      )
                    }
                    disabled={busy || !online}
                    className="rounded-md bg-white px-3 py-1.5 font-medium text-black disabled:opacity-40"
                  >
                    {busy ? t("wallet.confirm") : t("admin.confirmYes")}
                  </button>
                  <button
                    onClick={() => setConfirming(null)}
                    disabled={busy || !online}
                    className="rounded-md border border-neutral-700 px-3 py-1.5 text-neutral-300 disabled:opacity-40"
                  >
                    {t("common.cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => setConfirming(releaseKey)}
                  disabled={busy || !online}
                  aria-busy={pending === releaseKey}
                  className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800 disabled:opacity-40"
                >
                  {t("admin.pay")}
                </button>
                <button
                  onClick={() => setConfirming(refundKey)}
                  disabled={busy || !online}
                  aria-busy={pending === refundKey}
                  className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-800 disabled:opacity-40"
                >
                  {t("admin.refund")}
                </button>
              </div>
            )}
          </div>
        );
      })}

      {confirmingEntry && (
        <Modal
          title={
            confirmingRelease
              ? "Confirm payment to the institution"
              : "Confirm refund to the sponsor"
          }
          onClose={() => setConfirming(null)}
          busy={pending !== null}
        >
          <p className="text-xs text-neutral-200">
            {confirmingRelease
              ? `Pay ${confirmingAmount} to the institution? This is final.`
              : `Refund ${confirmingAmount} to the sponsor? This is final.`}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() =>
                resolve(
                  confirmingEntry.grant.grant_id,
                  confirmingEntry.term.term_index,
                  confirmingRelease,
                )
              }
              disabled={pending !== null}
              aria-busy={pending !== null}
              className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black disabled:opacity-40"
            >
              {pending !== null ? "Confirm in Freighter…" : "Yes, do it"}
            </button>
            <button
              onClick={() => setConfirming(null)}
              disabled={pending !== null}
              className="rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}

      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const grants = await api.grants({ status: "active" });
            for (const g of grants) {
              const terms = await api.terms(g.grant_id).catch(() => []);
              if (terms.some((t) => t.status === "disputed")) return false;
            }
            return true;
          }}
          onIndexed={loadDisputed}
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
    </div>
  );
}
