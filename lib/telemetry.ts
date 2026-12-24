// Privacy-respecting product analytics.
//
// Uses the Plausible Events API directly: no cookies, no cross-site tracking,
// no personal data. The caller passes only non-identifying properties. When no
// analytics domain is configured, or the visitor sends Do Not Track, every call
// is a safe no-op.

import { env } from "./env";

export type AnalyticsProperty = string | number | boolean | null | undefined;
export type AnalyticsProps = Record<string, AnalyticsProperty>;

export const ANALYTICS_EVENTS = {
  pageView: "page_view",
  walletConnect: "wallet_connect",
  walletConnectFailed: "wallet_connect_failed",
  grantCreate: "grant_create",
  grantCreateFailed: "grant_create_failed",
  grantAction: "grant_action",
  attestation: "attestation",
  attestationFailed: "attestation_failed",
  sweep: "sweep",
  sweepFailed: "sweep_failed",
  experimentExposure: "experiment_exposure",
} as const;

const EVENT_API_PATH = "/api/event";
const onceSent = new Set<string>();
let pending: Promise<void>[] = [];

export function isAnalyticsConfigured(): boolean {
  return Boolean(env.analyticsDomain);
}

/** Respect the browser's Do Not Track preference (and Global Privacy Control). */
export function isDoNotTrackEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    msDoNotTrack?: string;
  };
  if (nav.doNotTrack === "1" || nav.msDoNotTrack === "1") return true;
  if (typeof window !== "undefined") {
    const win = window as Window & { doNotTrack?: string };
    if (win.doNotTrack === "1") return true;
  }
  return nav.globalPrivacyControl === true;
}

function cleanProps(props?: AnalyticsProps): Record<string, string | number | boolean> | undefined {
  if (!props) return undefined;
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(props)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function siteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost";
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Send an event to Plausible. Returns a promise that resolves when the request
 * settles (or immediately when disabled); failures never throw.
 */
export function trackEvent(name: string, props?: AnalyticsProps): Promise<void> {
  if (!name || typeof window === "undefined") return Promise.resolve();
  if (!isAnalyticsConfigured() || isDoNotTrackEnabled()) return Promise.resolve();

  const domain = env.analyticsDomain;
  const host = env.analyticsHost.replace(/\/+$/, "");
  const payload: Record<string, unknown> = {
    n: name,
    u: siteUrl(window.location.pathname + window.location.search),
    d: domain,
  };
  const clean = cleanProps(props);
  if (clean) payload.p = clean;
  if (typeof document !== "undefined" && document.referrer) {
    payload.r = document.referrer;
  }

  try {
    const request = fetch(`${host}${EVENT_API_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: "omit",
    })
      .then(() => undefined)
      .catch(() => undefined);
    pending.push(request);
    return request;
  } catch {
    return Promise.resolve();
  }
}

/** Record a page view for the given path (defaults to the current location). */
export function trackPageView(path?: string, props?: AnalyticsProps): Promise<void> {
  if (!path) return trackEvent(ANALYTICS_EVENTS.pageView, props);
  if (typeof window === "undefined") return Promise.resolve();
  if (!isAnalyticsConfigured() || isDoNotTrackEnabled()) return Promise.resolve();
  const domain = env.analyticsDomain;
  const host = env.analyticsHost.replace(/\/+$/, "");
  const payload: Record<string, unknown> = {
    n: ANALYTICS_EVENTS.pageView,
    u: siteUrl(path),
    d: domain,
  };
  const clean = cleanProps(props);
  if (clean) payload.p = clean;
  try {
    const request = fetch(`${host}${EVENT_API_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: "omit",
    })
      .then(() => undefined)
      .catch(() => undefined);
    pending.push(request);
    return request;
  } catch {
    return Promise.resolve();
  }
}

/**
 * Track an event at most once per browser session. Used for experiment
 * exposures so repeated renders do not inflate the cohort counts.
 */
export function trackOnce(key: string, name: string, props?: AnalyticsProps): Promise<void> {
  if (onceSent.has(key)) return Promise.resolve();
  onceSent.add(key);
  return trackEvent(name, props);
}

/** Wait for all in-flight analytics requests (useful in tests). */
export async function flushAnalytics(): Promise<void> {
  const requests = pending;
  pending = [];
  await Promise.all(requests);
}

/** Clear module state between tests. */
export function resetAnalytics(): void {
  onceSent.clear();
  pending = [];
}
