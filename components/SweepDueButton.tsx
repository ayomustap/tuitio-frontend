"use client";

// Permissionless dashboard action that settles every due term across active
// grants using `TuitioEscrow.sweep(grant_ids)`, chunked into batches of 20.
// Any connected Freighter wallet may submit — not only sponsors or institutions.
import { FreighterEmptyState } from "./FreighterEmptyState";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";
import { escrowClient } from "@/lib/contracts";
import { walletErrorMessage } from "@/lib/walletErrors";
import { env } from "@/lib/env";
import { createTxGate } from "@/lib/txGuard";
import {
  MAX_SWEEP_BATCH,
  chunkGrantIds,
  fetchDueGrantIds,
  summarizeSweepBatches,
  unwrapSweepCount,
  type SweepBatchOutcome,
  type SweepSummary,
} from "@/lib/sweep";
import { t, tPlural, tRich } from "@/lib/i18n";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

interface CompletedSweep extends SweepSummary {
  submittedIds: number[];
}

/**
 * Permissionless button that settles due terms in batches of up to 20.
 *
 * @param props.initialDueGrantIds - Grant IDs known to be due; refreshed on mount.
 * @remarks Native buttons announce progress in text; explorer links use `rel="noreferrer"`.
 */
export function SweepDueButton({
  initialDueGrantIds = [],
}: {
  initialDueGrantIds?: number[];
}) {
  const { address, isFreighterInstalled, connect, connecting } = useWallet();
  const online = useOnlineStatus();
  const [dueIds, setDueIds] = useState<number[]>(initialDueGrantIds);
  const [progress, setProgress] = useState<string | null>(null);
  const [summary, setSummary] = useState<CompletedSweep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gate = useRef(createTxGate());

  const refreshDue = useCallback(async () => {
    try {
      const fresh = await fetchDueGrantIds();
      setDueIds(fresh);
      return fresh;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void refreshDue();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshDue]);

  async function handleSweep() {
    if (!address || dueIds.length === 0) return;
    if (!gate.current.tryAcquire()) return;

    const targetIds = [...dueIds];
    const batches = chunkGrantIds(targetIds, MAX_SWEEP_BATCH);
    const outcomes: SweepBatchOutcome[] = [];

    setError(null);
    setSummary(null);
    setProgress(
      batches.length > 1
        ? t("sweep.signingBatch", { batch: 1, total: batches.length })
        : t("tx.signing"),
    );

    try {
      const client = await escrowClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );

      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        if (batches.length > 1) {
          setProgress(t("sweep.settlingBatch", { batch: i + 1, total: batches.length }));
        }
        const tx = await client.sweep({ grant_ids: batch });
        const sent = await tx.signAndSend();
        const settled = unwrapSweepCount(sent.result);
        const txHash = sent.sendTransactionResponse?.hash;
        outcomes.push({ requested: batch.length, settled, txHash });
      }
    } catch (e) {
      setError(walletErrorMessage(e, t("sweep.failed")));
    } finally {
      gate.current.release();
      setProgress(null);
      if (outcomes.length > 0) {
        const tallied = summarizeSweepBatches(outcomes);
        const submittedIds = batches.slice(0, outcomes.length).flat();
        setSummary({ ...tallied, submittedIds });
      }
    }
  }

  if (isFreighterInstalled === false) {
    return <FreighterEmptyState />;
  }

  const busy = progress !== null;
  const count = dueIds.length;
  const batchesCount = Math.ceil(count / MAX_SWEEP_BATCH);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSweep}
          disabled={!address || count === 0 || busy || !online}
          aria-busy={busy}
          className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-800 disabled:opacity-40"
        >
          {busy ? progress : t("sweep.releaseAll", { count })}
        </button>

        {count > 0 && !address && (
          <button
            type="button"
            onClick={connect}
            disabled={connecting}
            className="rounded-md border border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:bg-neutral-800 disabled:opacity-50"
          >
            {connecting ? t("wallet.connecting") : t("sweep.connect")}
          </button>
        )}

        {!online && (
        <span className="text-xs text-amber-300">
          Offline — settlement is disabled until connectivity returns.
        </span>
      )}

      {count > MAX_SWEEP_BATCH && (
          <span className="text-xs text-neutral-400">
            {t("sweep.batched", { batches: batchesCount, size: MAX_SWEEP_BATCH })}
          </span>
        )}
      </div>

      {summary && (
        <div className="space-y-2 rounded-md border border-neutral-800 bg-neutral-900/60 p-3 text-xs">
          <p className="text-neutral-200">
            {tRich("sweep.result", {
              settled: <span className="font-mono font-medium text-emerald-400">{summary.settled}</span>,
              terms: tPlural("sweep.term", summary.settled),
              skipped: <span className="font-mono font-medium text-amber-300">{summary.skipped}</span>,
              requested: summary.requested,
            })}
          </p>
          {summary.txHashes.map((hash, idx) => (
            <TxResult
              key={hash}
              hash={hash}
              confirm={
                idx === summary.txHashes.length - 1
                  ? async () => {
                      const fresh = await fetchDueGrantIds();
                      const submittedSet = new Set(summary.submittedIds);
                      const stillDue = fresh.filter((id) => submittedSet.has(id)).length;
                      return summary.settled === 0 || stillDue <= summary.skipped;
                    }
                  : undefined
              }
              onIndexed={
                idx === summary.txHashes.length - 1
                  ? () => {
                      void refreshDue();
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      <TxStatusLive
        message={
          progress ?? (error ? `Sweep failed: ${error}` : null)
        }
      />
    </div>
  );
}
