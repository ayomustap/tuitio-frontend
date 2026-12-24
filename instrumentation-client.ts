// Browser-side Sentry: captures unhandled errors and performance traces before
// React hydrates. Expected errors such as wallet rejections are filtered out.

import * as Sentry from "@sentry/nextjs";
import { env } from "@/lib/env";
import { filterSentryEvent, parseSampleRate } from "@/lib/errorTracking";

const isProduction = process.env.NODE_ENV === "production";

Sentry.init({
  dsn: env.sentryDsn,
  environment: env.sentryEnvironment || process.env.NODE_ENV,
  tracesSampleRate: parseSampleRate(
    env.sentryTracesSampleRate,
    isProduction ? 0.1 : 1.0,
  ),
  beforeSend(event) {
    return filterSentryEvent(event);
  },
});

// Instrument App Router client navigations for performance monitoring.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
