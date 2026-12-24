"use client";

// Screen-reader live region for transaction progress and errors. The region is
// always present so assistive technology announces later status changes.

export function TxStatusLive({ message }: { message: string | null }) {
  return (
    <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {message ?? ""}
    </p>
  );
}
