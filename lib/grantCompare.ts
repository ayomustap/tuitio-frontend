// Side-by-side grant comparison (#105). Pure row building so the table and the
// tests share one definition of what is compared and what counts as different.

import type { Grant } from "./api";
import { GRANT_STATUS_LABEL, shortAddress } from "./format";

export const MIN_COMPARE = 2;
export const MAX_COMPARE = 4;

export interface CompareRow {
  key: string;
  label: string;
  values: string[];
  /** True when the grants do not all share the same value. */
  differs: boolean;
}

/** Toggles a grant id in the selection, capped at MAX_COMPARE. */
export function toggleSelection(selected: number[], id: number): number[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  return selected.length >= MAX_COMPARE ? selected : [...selected, id];
}

export function compareRows(grants: Grant[]): CompareRow[] {
  const pct = (g: Grant) =>
    g.terms_total > 0 ? `${g.next_term}/${g.terms_total} terms (${Math.round((g.next_term / g.terms_total) * 100)}%)` : "—";
  const defs: Array<[string, string, (g: Grant) => string]> = [
    ["status", "Status", (g) => GRANT_STATUS_LABEL[g.status] ?? g.status],
    ["institution", "Institution", (g) => shortAddress(g.institution)],
    ["term_amount", "Per term (raw units)", (g) => String(g.term_amount)],
    ["terms_total", "Total terms", (g) => String(g.terms_total)],
    ["progress", "Progress", pct],
    ["locked_amount", "In escrow (raw units)", (g) => String(g.locked_amount)],
    ["token", "Token", (g) => shortAddress(g.token)],
    ["sponsor", "Sponsor", (g) => shortAddress(g.sponsor)],
  ];
  return defs.map(([key, label, get]) => {
    const values = grants.map(get);
    return { key, label, values, differs: new Set(values).size > 1 };
  });
}
