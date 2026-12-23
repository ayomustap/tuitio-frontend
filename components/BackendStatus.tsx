"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { probeBackend } from "@/lib/health";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

const POLL_MS = 5000;

/**
 * Shows a notice while the backend is unreachable, so a cold demo backend
 * reads as "waking up" rather than as an app that is broken or empty.
 *
 * The public demo runs on a free tier that spins down when idle, so the first
 * visit after a lull can briefly fail. Server components already degrade to an
 * empty state in that window (see lib/api.ts); this adds the honest
 * explanation on top. It probes from the browser until the backend answers,
 * then calls router.refresh() once to re-run the server render and swap the
 * empty state for real data in place.
 */
/**
 * Shows a status banner while the backend is unreachable and polls
 * `/api/stats` until it recovers, then refreshes server components once.
 *
 * @remarks Banner uses `role="status"` and `aria-live="polite"`.
 */
export function BackendStatus() {
  const router = useRouter();
  const online = useOnlineStatus();
  const [unreachable, setUnreachable] = useState(false);
  const wasUnreachable = useRef(false);

  useEffect(() => {
    if (!online) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function tick() {
      const healthy = await probeBackend();
      if (!active) return;
      if (healthy) {
        setUnreachable(false);
        // Only refresh if we had shown the notice — on a healthy first load
        // the server already rendered the data, so a refresh would be wasted.
        if (wasUnreachable.current) {
          wasUnreachable.current = false;
          router.refresh();
        }
        return; // reachable: stop polling
      }
      wasUnreachable.current = true;
      setUnreachable(true);
      timer = setTimeout(tick, POLL_MS);
    }

    tick();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [router, online]);

  if (!online || !unreachable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-center text-sm text-amber-200"
    >
      The demo backend is waking up — it sleeps when idle on the free tier.
      Live data will appear here automatically in a few seconds.
    </div>
  );
}
