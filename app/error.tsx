"use client"; // Error boundaries must be Client Components.

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { t } from "@/lib/i18n";

// Route-level error boundary: catches uncaught exceptions thrown while
// rendering a page so the app shows a recoverable fallback instead of a blank
// crash. Server pages already `.catch()` their data fetches, so this mainly
// guards against unexpected render-time bugs.
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    reportError(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h2 className="text-xl font-semibold tracking-tight">{t("error.title")}</h2>
      <p className="text-sm text-neutral-400">
        {t("error.body")}
      </p>
      {error.digest && (
        <p className="font-mono text-xs text-neutral-600">{t("error.ref", { digest: error.digest })}</p>
      )}
      <button
        onClick={() => retry()}
        className="rounded-md border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 transition-colors hover:bg-neutral-800"
      >
        {t("error.retry")}
      </button>
    </div>
  );
}
