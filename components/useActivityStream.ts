"use client";

// Subscribes to the live activity SSE stream and auto-reconnects with backoff
// when the connection drops, so the feed resumes on its own after a blip
// instead of needing a manual reload (#61). It seeds from the server-rendered
// list, so the feed is never empty while connecting, and degrades quietly if
// the environment has no EventSource or the stream is unreachable.

import { useEffect, useState } from "react";
import type { Activity } from "@/lib/api";
import {
  ACTIVITY_STREAM_PATH,
  mergeActivities,
  parseActivityEvent,
  reconnectDelay,
} from "@/lib/activityStream";

export type StreamStatus = "connecting" | "live" | "reconnecting";

/**
 * Subscribes to the activity SSE stream with auto-reconnect.
 *
 * @param initial - Server-rendered rows used as the initial list.
 * @param path - SSE endpoint. Defaults to `ACTIVITY_STREAM_PATH` (`/api/stream/activity`).
 * @returns `{ activity, status }`; `status` is "connecting", "live", or "reconnecting".
 */
export function useActivityStream(initial: Activity[], path: string = ACTIVITY_STREAM_PATH) {
  const [activity, setActivity] = useState<Activity[]>(initial);
  const [status, setStatus] = useState<StreamStatus>("connecting");

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;

    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let closed = false;

    const connect = () => {
      if (closed) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const es = new EventSource(path);
      source = es;

      es.onopen = () => {
        if (closed) return;
        attempt = 0; // a clean connection resets the backoff
        setStatus("live");
      };

      es.onmessage = (event) => {
        if (closed) return;
        const parsed = parseActivityEvent(event.data);
        if (parsed) setActivity((current) => mergeActivities(current, [parsed]));
      };

      es.onerror = () => {
        // The browser retries some errors itself, but a dropped backend or a
        // non-2xx leaves the source CLOSED. Close and reconnect explicitly with
        // backoff so recovery is bounded and predictable.
        es.close();
        if (source === es) source = null;
        if (closed) return;
        attempt += 1;
        setStatus("reconnecting");
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(connect, reconnectDelay(attempt));
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (source) {
        // Drop handlers before closing so a late error event cannot schedule a
        // reconnect after the effect has unmounted (#146).
        source.onopen = null;
        source.onmessage = null;
        source.onerror = null;
        source.close();
        source = null;
      }
    };
  }, [path]);

  return { activity, status };
}
