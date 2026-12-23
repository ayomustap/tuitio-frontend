export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" role="status" aria-label="Loading page">
      <div className="h-8 w-48 rounded bg-neutral-800" />
      <div className="h-4 w-full max-w-xl rounded bg-neutral-900" />
      <div className="h-4 w-3/4 max-w-lg rounded bg-neutral-900" />
      <div className="grid gap-4 pt-4 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-lg border border-neutral-800 bg-neutral-900/50" />
        ))}
      </div>
    </div>
  );
}
