"use client";

// Role-gated contract actions for a grant. Each button appears only for the
// wallet that is allowed to call it: the institution attests, the sponsor
// disputes or cancels, release is permissionless once the window closes, and
// dispute resolution is admin-only.

import { useRef, useState } from "react";
import Link from "next/link";
import { useWallet, freighterSigner } from "./WalletProvider";
import { walletErrorMessage } from "@/lib/walletErrors";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";
import { DisputeWindow } from "./DisputeWindow";
import { ConfirmModal } from "./ConfirmModal";
import { escrowClient } from "@/lib/contracts";
import { env } from "@/lib/env";
import { api, type Grant, type Term } from "@/lib/api";
import { t, tRich } from "@/lib/i18n";
import { createTxGate } from "@/lib/txGuard";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

type Pending = string | null;

/**
 * Role-gated contract actions for a grant's current term.
 *
 * @param props.grant - Grant record.
 * @param props.terms - All terms for the grant, indexed by `term_index`.
 * @remarks Actions are native buttons with disabled states while signing.
 */
export function GrantActions({ grant, terms }: { grant: Grant; terms: Term[] }) {
  const { address } = useWallet();
  const online = useOnlineStatus();
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const gate = useRef(createTxGate());

  if (grant.status !== "active") {
    return (
      <p className="text-sm text-neutral-400">
        {grant.status === "completed" || grant.status === "cancelled"
          ? t(`grantActions.closed.${grant.status}`)
          : t("grantActions.closed.other", { status: grant.status })}
      </p>
    );
  }

  const currentTerm = terms[grant.next_term];
  if (!currentTerm) return null;

  const isSponsor = address === grant.sponsor;
  const isInstitution = address === grant.institution;

  const canAttest = isInstitution && currentTerm.status === "pending";
  const canDispute = isSponsor && currentTerm.status === "attested";
  // Checking the wall clock is intentionally impure: the button must reflect
  // whether the dispute window has closed at render time.
  // eslint-disable-next-line react-hooks/purity
  const nowSec = Date.now() / 1000;
  const canRelease = currentTerm.status === "attested" && nowSec >= currentTerm.release_after;
  const canCancel = isSponsor && currentTerm.status === "pending";

  const button =
    "rounded-md px-3 py-1.5 text-xs font-medium transition disabled:opacity-40";

  const attestArgs = {
    grant_id: grant.grant_id,
    term_index: currentTerm.term_index,
  };
  const disputeArgs = {
    grant_id: grant.grant_id,
    term_index: currentTerm.term_index,
  };
  const releaseArgs = {
    grant_id: grant.grant_id,
    term_index: currentTerm.term_index,
  };
  const cancelArgs = {
    grant_id: grant.grant_id,
  };

  async function handleAttest() {
    if (!address) return;
    setPending("attest");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Attest term",
        text: `Attest term ${currentTerm.term_index} for grant #${grant.grant_id}? This will mark the term as attested and release funds to the institution after the dispute window closes.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.attest_term(attestArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  async function handleDispute() {
    if (!address) return;
    setPending("dispute");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Dispute term",
        text: `Dispute term ${currentTerm.term_index} for grant #${grant.grant_id}? This will freeze the funds and open a dispute resolution window.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.dispute_term(disputeArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  async function handleRelease() {
    if (!address) return;
    setPending("release");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Release term",
        text: `Release term ${currentTerm.term_index} for grant #${grant.grant_id}? The dispute window has closed and funds are owed to the institution.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.release_term(releaseArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  async function handleCancel() {
    if (!address) return;
    setPending("cancel");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Cancel and refund",
        text: `Cancel grant #${grant.grant_id} and refund all escrowed funds to the sponsor?`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.cancel_grant(cancelArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {currentTerm.status === "attested" && (
        <DisputeWindow releaseAfter={currentTerm.release_after} />
      )}

      <div className="flex flex-wrap gap-2">
        {canAttest && (
          <button
            className={`${button} bg-emerald-700 text-white hover:bg-emerald-800`}
            disabled={pending !== null || !online}
            aria-busy={pending === "attest"}
            onClick={handleAttest}
          >
            {pending === "attest" ? t("tx.signing") : t("grantActions.attest", { term: currentTerm.term_index })}
          </button>
        )}
        {canDispute && (
          <button
            className={`${button} bg-red-700 text-white hover:bg-red-800`}
            disabled={pending !== null || !online}
            aria-busy={pending === "dispute"}
            onClick={handleDispute}
          >
            {pending === "dispute" ? t("tx.signing") : t("grantActions.dispute")}
          </button>
        )}
        {canRelease && (
          <button
            className={`${button} bg-sky-700 text-white hover:bg-sky-800`}
            disabled={pending !== null || !online}
            aria-busy={pending === "release"}
            onClick={handleRelease}
          >
            {pending === "release" ? t("tx.sending") : t("grantActions.release", { term: currentTerm.term_index })}
          </button>
        )}
        {canCancel && (
          <button
            className={`${button} border border-neutral-700 text-neutral-300 hover:bg-neutral-800`}
            disabled={pending !== null || !online}
            aria-busy={pending === "cancel"}
            onClick={handleCancel}
          >
            {pending === "cancel" ? t("tx.signing") : t("grantActions.cancel")}
          </button>
        )}
      </div>

      {!address && (
        <p className="text-xs text-neutral-500">
          {t("grantActions.connect")}
        </p>
      )}
      {!online && (
        <p className="text-xs text-amber-300">
          You are offline — cached grant data is read-only until connectivity returns.
        </p>
      )}
      {currentTerm.status === "disputed" && (
        <p className="text-xs text-neutral-500">
          {tRich("grantActions.disputed", {
            link: (
              <Link href="/admin" className="text-sky-400 underline decoration-dotted">
                {t("grantActions.disputeLink")}
              </Link>
            ),
          })}
        </p>
      )}
      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const fresh = await api.terms(grant.grant_id);
            const before = terms[currentTerm.term_index];
            const after = fresh[currentTerm.term_index];
            return Boolean(after && before && after.status !== before.status);
          }}
        />
      )}
      {error &&
        <p role="alert" className="text-xs text-red-400">{error}</p>}
      <TxStatusLive
        message={
          pending !== null
            ? "Transaction in progress. Confirm in Freighter."
            : error
              ? `Transaction failed: ${error}`
              : null
        }
      />
    </div>
  );
}