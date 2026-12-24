// Pure, React-free derivations for a grant's funding progress, so the
// released-vs-locked breakdown can be unit-tested directly and reused by both
// the grant row and the grant detail page.

import type { Grant } from "./api";

export interface GrantProgress {
  /** Smallest-unit amount already released to the institution. */
  released: number;
  /** Smallest-unit amount still locked in escrow. */
  locked: number;
  /** Released + locked: the funds accounted for by this grant right now. */
  accounted: number;
  /** Released as a fraction of accounted funds, clamped to 0..1. */
  releasedRatio: number;
  /** releasedRatio as a whole-number percentage (0..100), for labels and ARIA. */
  releasedPercent: number;
  /** Terms whose funds have been released. */
  termsSettled: number;
  /** Total terms in the grant. */
  termsTotal: number;
}

/**
 * Derives the released-vs-locked funding breakdown for a grant.
 *
 * Released funds are the per-term amount times the number of settled terms
 * (`next_term`, clamped into `[0, terms_total]` so malformed backend data can
 * never push the bar past full or negative). Locked funds come from the grant's
 * own `locked_amount`. The ratio is released over the funds currently accounted
 * for (released + locked); when nothing is accounted for it is 0 rather than
 * NaN, so the bar renders empty instead of breaking.
 */
export function grantProgress(
  grant: Pick<Grant, "term_amount" | "terms_total" | "next_term" | "locked_amount">,
): GrantProgress {
  const termAmount = Math.max(0, grant.term_amount);
  const termsTotal = Math.max(0, grant.terms_total);
  const termsSettled = Math.min(Math.max(0, grant.next_term), termsTotal);

  const released = termAmount * termsSettled;
  const locked = Math.max(0, grant.locked_amount);
  const accounted = released + locked;

  const releasedRatio = accounted > 0 ? Math.min(1, released / accounted) : 0;
  const releasedPercent = Math.round(releasedRatio * 100);

  return {
    released,
    locked,
    accounted,
    releasedRatio,
    releasedPercent,
    termsSettled,
    termsTotal,
  };
}
