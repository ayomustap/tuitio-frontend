"use client";

import { useRouter } from "next/navigation";

/**
 * A retryable error panel for when the backend proxy returns a 502 (backend
 * unavailable), shown in place of a misleading empty state. The "Try again"
 * button re-runs the server render via `router.refresh()`, so a recovered
 * backend fills in without a full page reload.
 *
 * `role="alert"` announces it to assistive tech; the amber palette matches the
 * app's existing "backend waking up" notice and reads correctly on the dark UI.
 */
export function RetryNotice({
  title = "Backend unavailable",
  message = "The server couldn’t reach the backend (502). This is usually a cold start on the free tier — try again in a moment.",
}: {
  title?: string;
  message?: string;
}) {
  const router = useRouter();

  return (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
    >
      <p className="font-medium">{title}</p>
      <p className="text-amber-200/80">{message}</p>
      <button
        type="button"
        onClick={() => router.refresh()}
        className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-amber-100 transition-colors hover:bg-amber-500/20"
      >
        Try again
      </button>
    </div>
  );
}
