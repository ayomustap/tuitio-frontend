// Server-side Sentry: errors from Server Components, route handlers and
// server actions, plus performance traces. Initialized from instrumentation.ts.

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
  integrations: [Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] })],
  // Drop expected failures such as wallet rejections before they leave the app.
  beforeSend(event) {
    return filterSentryEvent(event);
  },
  _experiments: { agentSetupComplete: true },
});
