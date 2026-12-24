// Streamed while the dashboard's data resolves. It lives in the (dashboard)
// route group so it covers only "/": a root loading.tsx would also wrap
// /grants/[id] and turn its 404 into a 200.

function Block({ className }: { className: string }) {
  return <div className={`rounded-lg border border-neutral-800 bg-neutral-900/50 ${className}`} />;
}

export default function DashboardLoading() {
  return (
    <div role="status" aria-busy="true" className="space-y-10">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-2 text-sm text-neutral-400">Loading grants and activity…</p>
      </section>

      <div aria-hidden="true" className="space-y-10 motion-safe:animate-pulse">
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Block key={i} className="h-20" />
          ))}
        </section>
        <Block className="h-24" />
        <section className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Block key={i} className="h-28" />
          ))}
        </section>
      </div>
    </div>
  );
}
