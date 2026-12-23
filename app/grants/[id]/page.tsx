import { notFound } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { formatTimestamp, GRANT_STATUS_LABEL, shortAddress } from "@/lib/format";
import { getTokenMetadata } from "@/lib/token";
import { TermsTimeline } from "@/components/TermsTimeline";
import { GrantActions } from "@/components/GrantActions";
import { CopyButton } from "@/components/CopyButton";
import { OfflineRecorder } from "@/components/OfflineRecorder";
import { TokenAmount, TokenLogo } from "@/components/TokenAmount";

export const dynamic = "force-dynamic";

export default async function GrantDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const grantId = Number(id);
  if (!Number.isInteger(grantId) || grantId < 0) notFound();

  // Only a real 404 means the grant does not exist and should render the
  // not-found page. Any other failure — a cold or unreachable backend, a 5xx,
  // a timeout — is transient, so rethrow it to the error boundary; the URL is
  // valid and a refresh recovers it once the backend is warm, rather than
  // burning a live grant into a permanent 404.
  const grant = await api.grant(grantId).catch((err: unknown) => {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  });
  if (!grant) notFound();
  const [terms, institution, token] = await Promise.all([
    api.terms(grantId).catch(() => []),
    api.institution(grant.institution).catch(() => null),
    getTokenMetadata(grant.token),
  ]);

  const total = grant.term_amount * grant.terms_total;
  const released = grant.term_amount * grant.next_term;

  return (
    <div className="space-y-8">
      <OfflineRecorder grant={grant} terms={terms} institution={institution} />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Grant #{grant.grant_id}</h1>
        <span className="rounded-full bg-neutral-800 px-3 py-1 text-xs text-neutral-300">
          {GRANT_STATUS_LABEL[grant.status] ?? grant.status}
        </span>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="font-mono text-lg">
            <TokenAmount amount={total} metadata={token} />
          </div>
          <div className="mt-1 text-xs text-neutral-400">Total committed</div>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="font-mono text-lg">
            <TokenAmount amount={released} metadata={token} />
          </div>
          <div className="mt-1 text-xs text-neutral-400">Settled so far</div>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="font-mono text-lg">
            <TokenAmount amount={grant.locked_amount} metadata={token} />
          </div>
          <div className="mt-1 text-xs text-neutral-400">Still in escrow</div>
        </div>
      </section>

      <section className="grid gap-2 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Sponsor</span>
          <span className="inline-flex items-center gap-1 font-mono">
            {shortAddress(grant.sponsor, 8)}
            <CopyButton value={grant.sponsor} label="Copy sponsor address" />
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Student</span>
          <span className="inline-flex items-center gap-1 font-mono">
            {shortAddress(grant.beneficiary, 8)}
            <CopyButton value={grant.beneficiary} label="Copy student address" />
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Institution</span>
          <span className="inline-flex items-center gap-1">
            {institution ? `${institution.name} (${institution.country})` : shortAddress(grant.institution, 8)}
            <CopyButton value={grant.institution} label="Copy institution address" />
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">Token</span>
          <span className="inline-flex items-center gap-1 font-mono" title={grant.token}>
            <TokenLogo symbol={token.symbol} />
            {token.name} ({token.symbol})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-400">Created</span>
          <span className="font-mono">{formatTimestamp(grant.created_at)}</span>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Terms</h2>
        <TermsTimeline terms={terms} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Actions</h2>
        <GrantActions grant={grant} terms={terms} />
      </section>
    </div>
  );
}
