// Classifies Freighter wallet failures into messages the user can act on.
// Freighter reports a locked wallet, a rejected signature and a missing
// extension through different shapes (error codes, plain strings, or nested
// error objects), so the raw message is not enough to tell them apart.

export type WalletErrorKind =
  | "not_installed"
  | "locked"
  | "rejected"
  | "network"
  | "unknown";

export interface WalletErrorInfo {
  kind: WalletErrorKind;
  message: string;
}

const MESSAGES: Record<WalletErrorKind, string> = {
  not_installed:
    "Freighter is not installed. Install the Freighter extension, then reload this page.",
  locked: "Your Freighter wallet is locked. Unlock it, then try again.",
  rejected:
    "You rejected the signature request. No transaction was sent.",
  network:
    "Freighter is on the wrong network. Switch it to the network this app uses, then try again.",
  unknown: "The wallet request failed. Check Freighter and try again.",
};

function textOf(error: unknown): string {
  if (error instanceof Error) {
    return `${error.message} ${String((error as { code?: unknown }).code ?? "")}`;
  }
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const parts: string[] = [];
    for (const key of ["message", "error", "code", "name"]) {
      const value = record[key];
      if (typeof value === "string" || typeof value === "number") {
        parts.push(String(value));
      }
    }
    if (parts.length > 0) return parts.join(" ");
    try {
      return JSON.stringify(error);
    } catch {
      return "";
    }
  }
  return "";
}

/**
 * Classify any thrown wallet error. `fallback` replaces the generic message
 * when the cause cannot be identified, so callers can keep context-specific
 * wording for real transaction failures.
 */
export function classifyWalletError(
  error: unknown,
  fallback: string = MESSAGES.unknown,
): WalletErrorInfo {
  const text = textOf(error).toLowerCase();

  if (
    /not installed|not available|no freighter|freighter.*missing|undefined is not an object/.test(
      text,
    ) ||
    text.includes("freighter is not connected")
  ) {
    if (/not installed|no freighter|freighter.*missing/.test(text)) {
      return { kind: "not_installed", message: MESSAGES.not_installed };
    }
  }

  if (/locked|unlock|blocked/.test(text)) {
    return { kind: "locked", message: MESSAGES.locked };
  }

  if (
    /user (declined|rejected|cancelled|canceled)|declined by user|rejected by user|declined to sign|signature.*(declined|rejected)|request.*(declined|rejected)|denied|action_rejected|user_rejected|\bcancell?ed\b/.test(
      text,
    )
  ) {
    return { kind: "rejected", message: MESSAGES.rejected };
  }

  if (
    /wrong network|network mismatch|unsupported network|passphrase mismatch|network passphrase/.test(
      text,
    )
  ) {
    return { kind: "network", message: MESSAGES.network };
  }

  if (/not installed|freighter.*missing|freighter.*unavailable/.test(text)) {
    return { kind: "not_installed", message: MESSAGES.not_installed };
  }

  return { kind: "unknown", message: fallback };
}

/** Actionable message for a thrown wallet error, with an optional fallback. */
export function walletErrorMessage(error: unknown, fallback?: string): string {
  return classifyWalletError(error, fallback).message;
}
