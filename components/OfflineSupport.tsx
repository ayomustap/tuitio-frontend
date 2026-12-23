"use client";

// Registers the offline service worker and the connectivity banner. The
// registration is silent when service workers are unsupported (tests, old
// browsers) and never blocks the page. When the connection returns, queued
// GET reads are replayed, the service worker flush is requested, and a
// `tuitio:sync` event lets mounted views refresh automatically.

import { useEffect, useState } from "react";
import { clearSyncedPendingUrls, flushPendingActions, getPendingActions } from "@/lib/offlineQueue";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;
    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        if (cancelled) return;
        if (registration.waiting) {
          registration.waiting.postMessage({ type: "SKIP_WAITING" });
        }
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              installing.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });
      } catch {
        // Service workers require HTTPS/localhost; leave online mode working.
      }
    };
    void register();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; urls?: string[] } | null;
      if (data?.type === "SYNC_COMPLETE" && Array.isArray(data.urls)) {
        clearSyncedPendingUrls(data.urls);
        window.dispatchEvent(new CustomEvent("tuitio:sync", { detail: data.urls }));
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = async () => {
      const before = getPendingActions().length;
      if (before === 0) return;
      const result = await flushPendingActions();
      if (result.synced > 0 || result.remaining !== before) {
        window.dispatchEvent(
          new CustomEvent("tuitio:sync", { detail: { synced: result.synced } }),
        );
      }
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.controller?.postMessage({ type: "FLUSH_PENDING" });
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  return null;
}

export function OfflineIndicator() {
  const online = useOnlineStatus();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const refresh = () => setPending(getPendingActions().length);
    const first = setTimeout(refresh, 0);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("tuitio:sync", refresh);
    return () => {
      clearTimeout(first);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("tuitio:sync", refresh);
    };
  }, []);

  if (online && pending === 0) return null;

  if (!online) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-center text-sm text-amber-200"
      >
        You&apos;re offline — showing cached grants in read-only mode.
        {pending > 0 && ` ${pending} pending update${pending === 1 ? "" : "s"} will sync when you reconnect.`}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-sky-500/30 bg-sky-500/10 px-6 py-2 text-center text-sm text-sky-200"
    >
      Back online — syncing {pending} pending update{pending === 1 ? "" : "s"}…
    </div>
  );
}
