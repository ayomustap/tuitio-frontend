"use client";

// Persistent testnet banner (#84): a small dismissible strip so nobody
// mistakes the demo for mainnet funds. The dismissal is remembered in
// localStorage; the banner renders only for non-public networks.

import { useSyncExternalStore } from "react";
import { env } from "@/lib/env";
import { dismissBanner, isBannerDismissed, isTestnet } from "@/lib/network";

const DISMISS_EVENT = "tuitio:testnet-banner-dismiss";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(DISMISS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DISMISS_EVENT, callback);
  };
}

export function TestnetBanner() {
  const hidden = useSyncExternalStore(
    subscribe,
    () => {
      if (!isTestnet(env.networkPassphrase)) return true;
      try {
        return isBannerDismissed(window.localStorage);
      } catch {
        return false;
      }
    },
    () => true,
  );

  if (hidden) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs text-amber-200"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <span>You are on a test network. Funds here have no real value.</span>
        <button
          type="button"
          onClick={() => {
            try {
              dismissBanner(window.localStorage);
            } catch {
              // Ignore storage failures; the event still hides it here.
            }
            window.dispatchEvent(new Event(DISMISS_EVENT));
          }}
          aria-label="Dismiss testnet banner"
          className="rounded px-2 py-0.5 text-amber-200/80 underline decoration-dotted hover:text-amber-100"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
