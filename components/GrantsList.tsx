"use client";

// Dashboard grants list with backend-driven filters and ordering (#38, #39).
// The sponsor, institution, status and order controls are sent to
// `GET /api/grants` so the indexer narrows the list. A debounced free-text
// search runs over the returned rows for id/address/token matching (#62).

import { useEffect, useRef, useState } from "react";
import { api, type Grant } from "@/lib/api";
import { grantMatches } from "@/lib/search";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import {
  DEFAULT_GRANT_SORT,
  GRANT_SORT_OPTIONS,
  GRANT_STATUS_OPTIONS,
  buildGrantFilters,
  type GrantSortOrder,
} from "@/lib/grantQuery";
import { GrantRowView } from "./GrantRowView";
import { GrantComparison } from "./GrantComparison";
import { MAX_COMPARE, MIN_COMPARE, toggleSelection } from "@/lib/grantCompare";
import { SearchInput } from "./SearchInput";
import { useTokenMetadata } from "./useTokenMetadata";
import { VirtualList } from "./VirtualList";

/**
 * Filterable, sortable, searchable grants list.
 *
 * @param props.initialGrants - Rows from the server page used as initial state.
 * @remarks Debounce is 300 ms; sort defaults to "newest".
 */
export function GrantsList({ initialGrants }: { initialGrants: Grant[] }) {
  const [search, setSearch] = useState("");
  const [sponsor, setSponsor] = useState("");
  const [institution, setInstitution] = useState("");
  const [status, setStatus] = useState("");
  const [order, setOrder] = useState<GrantSortOrder>(DEFAULT_GRANT_SORT);
  const [grants, setGrants] = useState(initialGrants);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [comparing, setComparing] = useState(false);

  const debouncedSearch = useDebouncedValue(search, 300);
  const debouncedSponsor = useDebouncedValue(sponsor, 300);
  const debouncedInstitution = useDebouncedValue(institution, 300);
  const firstRender = useRef(true);

  // Keep the list in sync when the server component refreshes its data (e.g.
  // after the backend wakes up). Scheduled so the first update is not
  // synchronous with the effect.
  useEffect(() => {
    const id = setTimeout(() => setGrants(initialGrants), 0);
    return () => clearTimeout(id);
  }, [initialGrants]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    let cancelled = false;
    const id = setTimeout(() => {
      setLoading(true);
      const filters = buildGrantFilters({
        search: "",
        sponsor: debouncedSponsor,
        institution: debouncedInstitution,
        status,
        order,
      });
      api
        .grants(filters)
        .then((rows) => {
          if (cancelled) return;
          setGrants(rows);
          setError(null);
        })
        .catch(() => {
          if (!cancelled) setError("Could not load grants from the API.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [debouncedSponsor, debouncedInstitution, status, order]);

  // Compare only grants still in the list (filters can drop a ticked one).
  const compared = grants.filter((g) => selected.includes(g.grant_id));
  const visible = grants.filter((g) => grantMatches(g, debouncedSearch));
  const hasFilters = Boolean(
    search.trim() || sponsor.trim() || institution.trim() || status,
  );
  const input =
    "w-full rounded-md border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-sm text-neutral-200 placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none";

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by id, address, token, or status…"
          label="Search grants"
        />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            value={sponsor}
            onChange={(e) => setSponsor(e.target.value)}
            placeholder="Sponsor address"
            aria-label="Filter by sponsor address"
            className={`${input} font-mono`}
          />
          <input
            type="text"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="Institution address"
            aria-label="Filter by institution address"
            className={`${input} font-mono`}
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className={input}
          >
            {GRANT_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={order}
            onChange={(e) => setOrder(e.target.value as GrantSortOrder)}
            aria-label="Sort grants"
            className={input}
          >
            {GRANT_SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {loading && <p className="text-xs text-neutral-500">Updating…</p>}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex items-center gap-3 text-xs text-neutral-400">
        <button
          type="button"
          disabled={compared.length < MIN_COMPARE}
          onClick={() => setComparing(true)}
          className="rounded-md border border-neutral-700 px-3 py-1.5 text-neutral-200 disabled:opacity-50"
        >
          Compare selected ({compared.length})
        </button>
        <span>Tick {MIN_COMPARE}–{MAX_COMPARE} grants to compare them side by side.</span>
      </div>
      {comparing && compared.length >= MIN_COMPARE && (
        <GrantComparison grants={compared} onClose={() => setComparing(false)} />
      )}

      {visible.length === 0 ? (
        <p className="text-sm text-neutral-400">
          {debouncedSearch.trim()
            ? `No grants match “${debouncedSearch.trim()}”.`
            : hasFilters
              ? "No grants match these filters."
              : "No grants indexed yet."}
        </p>
      ) : (
        <VirtualList
          items={visible}
          estimateSize={168}
          maxHeight={720}
          className="space-y-3"
          getKey={(g) => g.grant_id}
          renderItem={(g) => (
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                aria-label={`Select grant #${g.grant_id} to compare`}
                checked={selected.includes(g.grant_id)}
                onChange={() => setSelected((cur) => toggleSelection(cur, g.grant_id))}
                className="mt-5"
              />
              <div className="min-w-0 flex-1">
                <GrantItem grant={g} />
              </div>
            </div>
          )}
        />
      )}
    </div>
  );
}

function GrantItem({ grant }: { grant: Grant }) {
  const token = useTokenMetadata(grant.token);
  return <GrantRowView grant={grant} token={token} />;
}
