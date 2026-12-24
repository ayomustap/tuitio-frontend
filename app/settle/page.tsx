import { api } from "@/lib/api";
import Link from "next/link";
import { SettlementQueue } from "@/components/SettlementQueue";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function SettlePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  // Fetch the settlement queue from the backend. The backend evaluates
  // eligibility (active grant, current term attested, dispute window elapsed,
  // institution still verified) against the indexed read model, so this is a
  // single request rather than fetching every grant and its terms.
  const due = await api.dueGrants().catch(() => []);

  // Pagination is driven by the ?page= query param so this stays a server
  // component (no client state): the links below navigate between pages.
  const { page: pageParam } = await searchParams;
  const totalPages = Math.max(1, Math.ceil(due.length / PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number(pageParam) || 1));
  const pagedDue = due.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const linkClass =
    "rounded-md bg-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700";

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">Ready to settle</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          These terms have been attested and their dispute windows have closed,
          so the escrowed funds are owed to the institution. Anyone can release
          them — settling is permissionless.
        </p>
      </section>

      {due.length > PAGE_SIZE && (
        <div className="flex flex-col items-center gap-2 sm:flex-row">
          <span className="text-sm text-neutral-500">
            Showing {pagedDue.length} of {due.length} terms due · page {page} of{" "}
            {totalPages}
          </span>
          {page > 1 && (
            <Link href={`/settle?page=${page - 1}`} className={linkClass}>
              Previous
            </Link>
          )}
          {page < totalPages && (
            <Link href={`/settle?page=${page + 1}`} className={linkClass}>
              Next
            </Link>
          )}
        </div>
      )}

      <SettlementQueue due={pagedDue} />

      {due.length === 0 ? (
        <p className="text-sm text-neutral-500">
          No terms are due right now. Attested terms appear here once their
          dispute window closes.
        </p>
      ) : null}
    </div>
  );
}
