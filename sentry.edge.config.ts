// Edge-runtime Sentry (middleware and edge route handlers).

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
