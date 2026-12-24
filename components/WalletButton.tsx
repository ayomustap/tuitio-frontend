"use client";

import { useWallet } from "./WalletProvider";
import { FreighterEmptyState } from "./FreighterEmptyState";
import { shortAddress } from "@/lib/format";
import { t } from "@/lib/i18n";
import { CopyButton } from "./CopyButton";

/**
 * Shows a "Connect Freighter" button or the shortened connected address.
 *
 * @remarks Native button with disabled state while connecting; address has a labelled copy button.
 */
export function WalletButton() {
  const { address, isFreighterInstalled, connecting, error, connect } = useWallet();

  if (!isFreighterInstalled) {
    return <FreighterEmptyState />;
  }

  if (address) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-emerald-500/15 px-3 py-1.5 font-mono text-xs text-emerald-300">
        {shortAddress(address, 6)}
        <CopyButton value={address} label="Copy wallet address" />
      </span>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={connect}
        disabled={connecting}
        className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
      >
        {connecting ? t("wallet.connecting") : t("wallet.connect")}
      </button>
      {error && <span className="text-[10px] text-red-400">{error}</span>}
    </div>
  );
}
