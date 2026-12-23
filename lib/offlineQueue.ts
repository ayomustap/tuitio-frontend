// A tiny persistent queue of read actions (GET requests) that could not reach
// the backend while offline. When connectivity returns, the app replays them
// and broadcasts a sync event so mounted views can refresh from the now-warm
// cache. Stored in localStorage so a reload while offline does not lose them.

export const PENDING_ACTIONS_KEY = "tuitio:pending-actions:v1";
export const MAX_PENDING_ACTIONS = 50;

export interface PendingAction {
  id: string;
  url: string;
  method: "GET";
  createdAt: number;
  attempts: number;
}

export interface FlushResult {
  synced: number;
  failed: number;
  remaining: number;
}

function storage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const s = window.localStorage;
    if (!s) return null;
    const probe = "__tuitio_queue_probe__";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function isPending(value: unknown): value is PendingAction {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<PendingAction>;
  return (
    typeof v.id === "string" &&
    typeof v.url === "string" &&
    v.url.length > 0 &&
    v.method === "GET" &&
    typeof v.createdAt === "number" &&
    typeof v.attempts === "number"
  );
}

export function getPendingActions(): PendingAction[] {
  const s = storage();
  if (!s) return [];
  try {
    const raw = s.getItem(PENDING_ACTIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isPending);
  } catch {
    return [];
  }
}

function writePending(actions: PendingAction[]): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(PENDING_ACTIONS_KEY, JSON.stringify(actions.slice(0, MAX_PENDING_ACTIONS)));
  } catch {
    // Best-effort only.
  }
}

/** Queue a GET path that failed offline; duplicate URLs are coalesced. */
export function enqueuePendingAction(
  url: string,
  now: number = Date.now(),
): PendingAction | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const actions = getPendingActions();
  const existing = actions.find((a) => a.url === trimmed);
  if (existing) return existing;

  const action: PendingAction = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    url: trimmed,
    method: "GET",
    createdAt: now,
    attempts: 0,
  };
  actions.unshift(action);
  writePending(actions);
  return action;
}

export function removePendingAction(id: string): void {
  writePending(getPendingActions().filter((a) => a.id !== id));
}

/** Called after a successful replay of a queued URL from the service worker. */
export function clearSyncedPendingUrls(urls: readonly string[]): number {
  if (urls.length === 0) return 0;
  const set = new Set(urls);
  const before = getPendingActions();
  const after = before.filter((a) => !set.has(a.url));
  writePending(after);
  return before.length - after.length;
}

export function clearPendingActions(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(PENDING_ACTIONS_KEY);
  } catch {
    // Ignore.
  }
}

/**
 * Replays queued GET requests. Successful ones are removed; failures stay with
 * an incremented attempt counter for the next reconnect.
 */
export async function flushPendingActions(
  fetchImpl: typeof fetch = fetch,
): Promise<FlushResult> {
  const actions = getPendingActions();
  if (actions.length === 0) return { synced: 0, failed: 0, remaining: 0 };

  let synced = 0;
  let failed = 0;
  const remaining: PendingAction[] = [];

  for (const action of actions) {
    try {
      const res = await fetchImpl(action.url, { cache: "no-store" });
      if (res.ok) {
        synced += 1;
      } else {
        failed += 1;
        remaining.push({ ...action, attempts: action.attempts + 1 });
      }
    } catch {
      failed += 1;
      remaining.push({ ...action, attempts: action.attempts + 1 });
    }
  }

  writePending(remaining);
  return { synced, failed, remaining: remaining.length };
}
