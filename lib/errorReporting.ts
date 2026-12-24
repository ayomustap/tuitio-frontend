// Client/server helper that sends unexpected errors to Sentry while ignoring
// expected user-facing failures such as wallet rejections.

import * as Sentry from "@sentry/nextjs";
import { shouldReportError } from "./errorTracking";

export function reportError(error: unknown, extra?: Record<string, unknown>): void {
  if (!shouldReportError(error)) return;
  Sentry.captureException(error, extra ? { extra } : undefined);
}
