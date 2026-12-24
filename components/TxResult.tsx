"use client";

// Shows what happened to a submitted transaction: the hash linked to a block
// explorer, and whether the indexer has caught up yet. Writes go straight to
// the chain, so the read model trails by a polling cycle. The transaction is
// tracked from "pending" (on the network, not yet indexed) to confirmed, with
// a spinner shown until it resolves, so the user sees progress rather than a
// single terminal state (#60).

import { useEffect, useState } from "react";
import { explorerTxUrl } from "@/lib/env";
import { CopyButton } from "./CopyButton";
import {
  type TxPhase,
  isTerminalPhase,
  nextTxPhase,
  phaseMessage,
  txPollDelay,
  TX_CONFIRM_DEADLINE_MS,
} from "@/lib/txStatus";
import { t } from "@/lib/i18n";

/** Small inline spinner shown while a transaction is still pending. */
function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-amber-300/40 border-t-amber-300 align-[-1px]"
    />
  );
}

/**
 * Shows a transaction hash, explorer link, and indexer confirmation status.
 *
 * @param props.hash - Transaction hash.
 * @param props.confirm - Polls until the indexed read model reflects the write; omit to skip polling.
 * @param props.onIndexed - Called once when `confirm()` first returns true.
 * @remarks Phase text accompanies the spinner; link opens in a new tab with `rel="noreferrer"`.
 */
export function TxResult({
  hash,
  confirm,
  onIndexed,
}: {
  hash: string;
  /// Resolves true once the indexed read model reflects the transaction.
  confirm?: () => Promise<boolean>;
  onIndexed?: () => void;
}) {
  const [phase, setPhase] = useState<TxPhase>("pending");
  const liveRegionId = `tx-result-${hash.slice(0, 8)}`;

  useEffect(() => {
    if (!confirm) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = Date.now();
    let attempt = 0;

    const tick = async () => {
      if (cancelled) return;
      let confirmed = false;
      try {
        confirmed = await confirm();
      } catch {
        // Keep polling; a transient API error is not a failed transaction.
      }
      if (cancelled) return;

      const next = nextTxPhase(confirmed, Date.now() - start, TX_CONFIRM_DEADLINE_MS);
      setPhase(next);
      if (next === "indexed") {
        onIndexed?.();
        return;
      }
      if (isTerminalPhase(next)) return;

      attempt += 1;
      timer = setTimeout(tick, txPollDelay(attempt));
    };

    // Track every rescheduled timer so unmounting clears the pending poll
    // instead of leaking it until the next tick fires (#146).
    timer = setTimeout(tick, txPollDelay(1));
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [hash, confirm, onIndexed]);

  const tone = {
    pending: "text-amber-300",
    indexed: "text-emerald-400",
    timeout: "text-neutral-400",
  }[phase];

  return (
    <div className="space-y-1 text-xs">
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={`flex items-center gap-2 ${tone}`}
      >
        {phase === "pending" && <Spinner />}
        {phaseMessage(phase)}
      </p>
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        id={liveRegionId}
      >
        {phaseMessage(phase)}
      </div>
      <div className="flex items-center gap-2">
        <a
          href={explorerTxUrl(hash)}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-sky-400 underline decoration-dotted hover:text-sky-300"
        >
          {t("tx.viewOnExplorer", { hash: hash.slice(0, 16) })}
        </a>
        <CopyButton value={hash} label="Copy transaction hash" />
      </div>
    </div>
  );
}
