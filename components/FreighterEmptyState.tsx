"use client";

import { useWallet } from "./WalletProvider";

export function FreighterEmptyState() {
  const { isFreighterInstalled, connect, connecting } = useWallet();

  if (isFreighterInstalled) return null;

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6 text-center">
      <p className="text-sm text-neutral-400">
        To interact with Tuitio you need the Freighter wallet extension.
      </p>
      <div className="mt-4 flex flex-col items-center gap-2">
        <a
          href="https://freighter.app"
          target="_blank"
          rel="noreferrer"
          className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 transition"
        >
          Install Freighter
        </a>
        <div
          className={`text-xs text-neutral-500 ${connecting ? "hidden" : ""}`}
        >
          Switch your wallet to the Stellar testnet after installation.
        </div>
      </div>
    </div>
  );
}