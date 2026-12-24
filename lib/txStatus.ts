// A submitted transaction moves from "pending" — accepted by the network but
// not yet reflected by the indexed read model — to "indexed" once the indexer
// catches up, or to "timeout" if it has not caught up within the deadline (#60).
// The transaction is on chain regardless; "timeout" only means the UI stopped
// waiting. The progression and the poll cadence are pure so they can be tested
// without rendering or real timers.

import { backoffDelay, type BackoffOptions } from "./backoff";
import { t } from "./i18n";

export type TxPhase = "pending" | "indexed" | "timeout";

/** Terminal phases need no further polling and hide the spinner. */
export function isTerminalPhase(phase: TxPhase): boolean {
  return phase === "indexed" || phase === "timeout";
}

/**
 * The phase to show given the latest confirmation probe and how long we have
 * been waiting. A positive confirmation wins immediately; otherwise the tx
 * stays "pending" until the deadline, after which the UI gives up with
 * "timeout".
 */
export function nextTxPhase(
  confirmed: boolean,
  elapsedMs: number,
  deadlineMs: number,
): TxPhase {
  if (confirmed) return "indexed";
  if (elapsedMs >= deadlineMs) return "timeout";
  return "pending";
}

/** How long the UI waits for the indexer before giving up. */
export const TX_CONFIRM_DEADLINE_MS = 45_000;

/** Backoff for the indexer poll: start at ~2s and ease off so a slow indexer is
 * not hammered, capped so it stays responsive. */
export const TX_POLL_BACKOFF: BackoffOptions = { baseMs: 2_000, factor: 1.5, maxMs: 8_000 };

/** Delay before indexer poll `attempt` (1-based). */
export function txPollDelay(attempt: number, opts: BackoffOptions = TX_POLL_BACKOFF): number {
  return backoffDelay(attempt, opts);
}

const PHASE_MESSAGE: Record<TxPhase, string> = {
  pending: t("tx.pending"),
  indexed: t("tx.indexed"),
  timeout: t("tx.timeout"),
};

export function phaseMessage(phase: TxPhase): string {
  return PHASE_MESSAGE[phase];
}
