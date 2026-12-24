// Stable, random, non-identifying id kept in localStorage. Used for feature
// flag rollout bucketing and A/B experiment assignment. It is not linked to a
// wallet address and contains no personal data.

const STORAGE_KEY = "tuitio:anonymous-id";
let memoryId: string | null = null;

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getAnonymousId(): string {
  if (typeof window === "undefined") return "server";
  if (memoryId) return memoryId;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      memoryId = stored;
      return stored;
    }
    const fresh = generateId();
    window.localStorage.setItem(STORAGE_KEY, fresh);
    memoryId = fresh;
    return fresh;
  } catch {
    memoryId = generateId();
    return memoryId;
  }
}

/** Clear the in-memory id between tests. */
export function resetAnonymousId(): void {
  memoryId = null;
}
