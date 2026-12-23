// Pure helpers for the sponsor settlement alert: given the global settlement
// queue and a sponsor's grants, work out which of the sponsor's grants have a
// term ready to release. Kept free of React so the filtering can be unit-tested
// directly.

import { api, type DueTerm } from "./api";

/// The settlement-queue entries that belong to a sponsor's grants, in the
/// queue's original (soonest-due-first) order.
export function sponsorDueTerms(
  due: readonly DueTerm[],
  sponsorGrantIds: Iterable<number>,
): DueTerm[] {
  const mine = new Set(sponsorGrantIds);
  return due.filter((d) => mine.has(d.grant_id));
}

/// How many distinct grants a list of due entries covers. A grant can in
/// principle appear more than once, so the badge counts grants, not rows.
export function distinctGrantCount(
  entries: readonly { grant_id: number }[],
): number {
  return new Set(entries.map((e) => e.grant_id)).size;
}

/// Fetches the settlement-queue entries for a sponsor's own grants: one call
/// for the sponsor's grants, one for the global queue, intersected. Takes the
/// API client so it can be tested without a backend.
export async function fetchSponsorDueTerms(
  address: string,
  client: Pick<typeof api, "grants" | "dueGrants"> = api,
): Promise<DueTerm[]> {
  const [grants, due] = await Promise.all([
    client.grants({ sponsor: address }),
    client.dueGrants(),
  ]);
  return sponsorDueTerms(
    due,
    grants.map((g) => g.grant_id),
  );
}
