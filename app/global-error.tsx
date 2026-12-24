"use client"; // Error boundaries must be Client Components.

import { useEffect } from "react";
import { reportError } from "@/lib/errorReporting";
import { locale, t } from "@/lib/i18n";

// Catches errors thrown in the root layout itself, where the normal error.tsx
// boundary (which renders inside the layout) cannot help. It replaces the root
// layout, so it must supply its own <html> and <body>.
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-neutral-950 text-neutral-100 antialiased">
        <div className="mx-auto max-w-lg space-y-4 px-6 py-16 text-center">
          <h2 className="text-xl font-semibold tracking-tight">{t("error.title")}</h2>
          <p className="text-sm text-neutral-400">
            {t("error.globalBody")}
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
      </body>
    </html>
  );
}
