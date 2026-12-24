"use client";

import type { Grant } from "@/lib/api";
import { compareRows } from "@/lib/grantCompare";

// Side-by-side table for the grants a sponsor ticked in the list. Rows whose
// values differ are marked so the differences stand out.
export function GrantComparison({ grants, onClose }: { grants: Grant[]; onClose: () => void }) {
  const rows = compareRows(grants);
  return (
    <section aria-label="Grant comparison" className="space-y-3 rounded-lg border border-neutral-700 bg-neutral-900/60 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Comparing {grants.length} grants</h2>
        <button type="button" onClick={onClose} className="text-xs underline">
          Close comparison
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-neutral-400">
              <th scope="col" className="py-2 pr-4 font-normal">
                Term
              </th>
              {grants.map((g) => (
                <th key={g.grant_id} scope="col" className="py-2 pr-4 font-medium text-neutral-200">
                  Grant #{g.grant_id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={`border-t border-neutral-800 ${r.differs ? "bg-amber-500/10" : ""}`}>
                <th scope="row" className="py-2 pr-4 text-xs font-normal text-neutral-400">
                  {r.label}
                  {r.differs && <span className="ml-2 text-amber-300">differs</span>}
                </th>
                {r.values.map((v, i) => (
                  <td key={grants[i].grant_id} className="py-2 pr-4 font-mono text-neutral-200">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
