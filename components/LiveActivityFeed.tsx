"use client";

// Live wrapper around ActivityFeed: seeds from the server-rendered rows and
// appends events from the auto-reconnecting SSE stream (#61), with a small
// status dot so a dropped-and-reconnecting stream is visible rather than silent.

import type { Activity } from "@/lib/api";
import { t } from "@/lib/i18n";
import { ActivityFeed } from "./ActivityFeed";
import { useActivityStream, type StreamStatus } from "./useActivityStream";

const STATUS: Record<StreamStatus, { dot: string; label: string }> = {
  connecting: { dot: "bg-amber-400", label: t("activity.stream.connecting") },
  live: { dot: "bg-emerald-400", label: t("activity.stream.live") },
  reconnecting: { dot: "bg-amber-400 animate-pulse", label: t("activity.stream.reconnecting") },
};

/**
 * Live wrapper around {@link ActivityFeed} backed by the SSE stream.
 *
 * @param props.initialActivity - Server-rendered rows used as the initial list.
 * @remarks Status text accompanies the connection dot.
 */
export function LiveActivityFeed({ initialActivity }: { initialActivity: Activity[] }) {
  const { activity, status } = useActivityStream(initialActivity);
  const s = STATUS[status];

  return (
    <div>
      <div className="flex items-center justify-end gap-1.5 px-4 pt-3 text-xs text-neutral-500">
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
        <span>{s.label}</span>
      </div>
      <ActivityFeed activity={activity} />
    </div>
  );
}
