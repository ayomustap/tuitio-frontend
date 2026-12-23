import Link from "next/link";

export default function GrantLoading() {
  return (
    <div className="animate-pulse space-y-8" aria-label="Loading grant" role="status">
      <div className="flex items-center justify-between">
        <div className="h-8 w-40 rounded bg-neutral-800" />
        <div className="h-6 w-20 rounded-full bg-neutral-800" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
            <div className="h-5 w-24 rounded bg-neutral-800" />
            <div className="mt-2 h-3 w-28 rounded bg-neutral-800/70" />
          </div>
        ))}
      </div>
      <div className="h-36 rounded-lg border border-neutral-800 bg-neutral-900/50" />
      <div className="space-y-3">
        <div className="h-5 w-20 rounded bg-neutral-800" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 rounded-lg border border-neutral-800 bg-neutral-900/50" />
        ))}
      </div>
      <p className="text-sm text-neutral-500">Loading grant details…</p>
      <Link href="/" className="text-xs text-neutral-400 underline underline-offset-2">
        Back to dashboard
      </Link>
    </div>
  );
}
