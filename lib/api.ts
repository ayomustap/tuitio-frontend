// Typed client for the tuitio-backend REST API. Used by server components;
// the backend URL is public because every endpoint is read-only.

import { retry, type BackoffOptions } from "./backoff";
import { enqueuePendingAction } from "./offlineQueue";

export interface Institution {
  address: string;
  payout: string;
  name: string;
  country: string;
  status: string;
  registered_at: number;
}

export interface GrantFilters {
  sponsor?: string;
  institution?: string;
  status?: string;
  /// Ordering for the grants list: newest, most-funded or most-overdue.
  order?: string;
}

export interface Grant {
  grant_id: number;
  sponsor: string;
  beneficiary: string;
  institution: string;
  token: string;
  term_amount: number;
  terms_total: number;
  next_term: number;
  status: string;
  created_at: number;
  locked_amount: number;
}

export interface Term {
  grant_id: number;
  term_index: number;
  status: string;
  attested_at: number;
  release_after: number;
}

export interface Activity {
  ledger: number;
  tx_hash: string;
  contract: string;
  event: string;
  payload: Record<string, unknown>;
  seen_at: string;
}

/**
 * One entry in the settlement queue: a grant whose current term is releasable
 * now (attested, past its dispute window, at a still-verified institution).
 * Returned by `GET /api/grants/due`, which mirrors the escrow contract's
 * `settleable` view against the indexed read model.
 */
export interface DueTerm {
  grant_id: number;
  term_index: number;
  release_after: number;
  institution: string;
  term_amount: number;
  token: string;
}

export interface Stats {
  institutions_total: number;
  institutions_live: number;
  grants_total: number;
  grants_active: number;
  terms_released: number;
  terms_disputed: number;
  terms_refunded: number;
}

/**
 * The list endpoints (`/api/institutions`, `/api/grants`, `/api/activity`)
 * return a keyset-pagination envelope rather than a bare array. The client
 * unwraps it to `items` for callers that only need the current page.
 */
export interface Page<T> {
  items: T[];
  next_cursor?: string | null;
}

// Server components call the backend directly (same host by default);
// client components use a same-origin relative path, served by the
// app/api/[...path] proxy. This keeps the app working no matter what public
// URL the backend sits behind.
const baseUrl = () =>
  typeof window === "undefined"
    ? (process.env.API_URL?.trim() ||
        process.env.NEXT_PUBLIC_API_URL?.trim() ||
        "http://127.0.0.1:8080")
    : "";

// A server-side render must never hang waiting on the backend. On a free-tier
// host the service spins down when idle, so the first request after a lull
// blocks for the length of a cold start. Without a bound, that blocks the
// server render until the serverless platform kills it with a 504 — the whole
// page fails rather than degrading. A bounded timeout turns the hang into a
// prompt rejection, which every page already absorbs with a `.catch()`
// fallback, so the shell renders its empty state and recovers once the backend
// is warm. Tunable via API_TIMEOUT_MS (milliseconds); kept well under a typical
// 10s function limit by default.
export const DEFAULT_TIMEOUT_MS = 8000;

/** Parse API_TIMEOUT_MS, falling back to the default for anything non-positive. */
export function parseTimeoutMs(raw: string | undefined): number {
  const trimmed = raw?.trim();
  const n = trimmed ? Number(trimmed) : NaN;
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_MS;
}

export const serverTimeoutMs = parseTimeoutMs(process.env.API_TIMEOUT_MS);

/**
 * Thrown for a non-2xx API response, carrying the HTTP status so a caller can
 * tell a genuine 404 (the resource does not exist) from a transient failure (a
 * cold or unreachable backend, a 5xx). The distinction matters: a 404 should
 * render a permanent not-found page, but a transient failure must not — the URL
 * is valid and a refresh should recover it once the backend is warm.
 */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, path: string) {
    super(`API ${path}: ${status}`);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * True when an error is the app/api proxy's "backend unavailable" signal: an
 * {@link ApiError} with HTTP 502. The proxy (see app/api/[...path]/route.ts)
 * returns 502 only when it cannot reach the backend at all — a cold start, a
 * timeout, a moved tunnel. That is categorically different from the backend
 * answering 200 with an empty list, and callers must not collapse the two into
 * the same empty state: a 502 is retryable and should say so, an empty result
 * is the truth. A genuine 404, a backend-emitted 5xx, or a network TypeError
 * are deliberately not treated as this signal.
 */
export function isBackendUnavailable(err: unknown): boolean {
  return err instanceof ApiError && err.status === 502;
}

/**
 * The outcome of a data load: either the data, or a failure tagged with whether
 * it was a backend-unavailable (502) error. Lets a server component tell a
 * retryable outage apart from a real empty result and render the right UI,
 * without having to catch and re-classify `ApiError` at every call site.
 */
export type Loaded<T> =
  | { ok: true; data: T }
  | { ok: false; unavailable: boolean; error: unknown };

/** Runs a fetch and classifies any failure via {@link isBackendUnavailable}. */
export async function load<T>(fn: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return { ok: false, unavailable: isBackendUnavailable(error), error };
  }
}

/** How many times a client-side GET retries a transient failure, and the
 * backoff that spaces those retries. Tunable via NEXT_PUBLIC_API_RETRIES and
 * NEXT_PUBLIC_API_RETRY_BASE_MS; read at call time so tests can override them. */
export const DEFAULT_CLIENT_RETRIES = 3;
export const DEFAULT_RETRY_BASE_MS = 300;

/** Parse a non-negative integer count, falling back for anything invalid. */
export function parseRetries(raw: string | undefined, fallback = DEFAULT_CLIENT_RETRIES): number {
  const n = raw?.trim() ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

/** Parse a non-negative millisecond value (0 is allowed, for tests), falling
 * back to the retry base default for anything invalid. */
export function parseRetryBaseMs(raw: string | undefined): number {
  const n = raw?.trim() ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_RETRY_BASE_MS;
}

function clientBackoff(): { retries: number } & BackoffOptions {
  return {
    retries: parseRetries(process.env.NEXT_PUBLIC_API_RETRIES),
    baseMs: parseRetryBaseMs(process.env.NEXT_PUBLIC_API_RETRY_BASE_MS),
  };
}

/**
 * A transient failure worth retrying client-side: a network error (fetch
 * throws) or a cold/overloaded backend answering 5xx, 408, or 429. Every other
 * answer — a 404, any 4xx, or a malformed body (a SyntaxError from .json()) —
 * is a definite result and is surfaced immediately without retrying.
 */
export function isTransient(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status >= 500 || error.status === 408 || error.status === 429;
  }
  return error instanceof TypeError;
}

async function fetchOnce<T>(path: string): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    cache: "no-store",
    // Only the server render is at risk of a 504; in the browser the request
    // is same-origin through the proxy, which carries its own timeout.
    ...(typeof window === "undefined"
      ? { signal: AbortSignal.timeout(serverTimeoutMs) }
      : {}),
  });
  if (!res.ok) {
    throw new ApiError(res.status, path);
  }
  return res.json() as Promise<T>;
}

async function get<T>(path: string): Promise<T> {
  // The server render stays a single bounded attempt: retrying there would
  // stack timeouts and turn a cold start into a 504. The browser polls after
  // every write and reaches the backend through the proxy, so a transient blip
  // (a cold backend's 502/5xx, a dropped request) should recover on its own
  // with a few backed-off retries rather than surfacing to the user.
  if (typeof window === "undefined") {
    return fetchOnce<T>(path);
  }
  const { retries, ...backoff } = clientBackoff();
  try {
    return await retry(() => fetchOnce<T>(path), {
      retries,
      ...backoff,
      shouldRetry: isTransient,
    });
  } catch (error) {
    // A browser request that still fails after retries is usually a
    // connectivity drop. Remember the read so it can be replayed when the
    // connection returns, rather than silently losing the user's intent. A
    // 5xx from a reachable (just cold) backend is not queued this way; the
    // normal retry/refresh paths recover it.
    const offline =
      typeof navigator !== "undefined" && navigator.onLine === false;
    if (
      typeof window !== "undefined" &&
      (offline || error instanceof TypeError)
    ) {
      enqueuePendingAction(path);
    }
    throw error;
  }
}

function isPage<T>(body: unknown): body is Page<T> {
  return (
    typeof body === "object" &&
    body !== null &&
    Array.isArray((body as { items?: unknown }).items)
  );
}

/**
 * Fetches a list endpoint and returns the current page's items. The backend
 * wraps list results in a `{ items, next_cursor }` envelope; this unwraps it so
 * callers get the plain array they render. A bare array is still accepted so
 * the client keeps working against a fixture or an older backend build that
 * returns one directly, and an unrecognised shape degrades to an empty list
 * rather than handing a component a non-iterable object.
 */
async function getList<T>(path: string): Promise<T[]> {
  const body = await get<T[] | Page<T>>(path);
  if (Array.isArray(body)) return body;
  if (isPage<T>(body)) return body.items;
  return [];
}

export const api = {
  stats: () => get<Stats>("/api/stats"),
  institutions: () => getList<Institution>("/api/institutions"),
  institution: (address: string) => get<Institution>(`/api/institutions/${address}`),
  grants: (filters: GrantFilters = {}) => {
    const q = new URLSearchParams(
      Object.entries(filters)
        .map(([k, v]) => [k, typeof v === "string" ? v.trim() : v] as const)
        .filter(([, v]) => v) as [string, string][],
    );
    const suffix = q.size > 0 ? `?${q}` : "";
    return getList<Grant>(`/api/grants${suffix}`);
  },
  grant: (id: number) => get<Grant>(`/api/grants/${id}`),
  terms: (id: number) => get<Term[]>(`/api/grants/${id}/terms`),
  activity: (limit = 20) => getList<Activity>(`/api/activity?limit=${limit}`),
  // The settlement queue. `asOf` (unix seconds) previews what will be due at a
  // future time; omitted, the backend evaluates against now.
  dueGrants: (asOf?: number) =>
    getList<DueTerm>(`/api/grants/due${asOf !== undefined ? `?as_of=${asOf}` : ""}`),
};
