"use client";

// Client hooks that subscribe to `resolveTokenMetadata`, rendering fallback env
// metadata immediately on first paint and upgrading once on-chain discovery
// resolves (or immediately from the cache on subsequent mounts).

import { useEffect, useState } from "react";
import {
  fallbackTokenMetadata,
  peekTokenMetadata,
  resolveTokenMetadata,
  type TokenMetadata,
} from "@/lib/token";

/**
 * Resolves token metadata for one contract, with env fallback on first render.
 *
 * @param contractId - Token contract address.
 * @returns `{ name, symbol, decimals }`; updates once discovery resolves.
 */
export function useTokenMetadata(contractId: string): TokenMetadata {
  const [metadata, setMetadata] = useState<TokenMetadata>(
    () => peekTokenMetadata(contractId) ?? fallbackTokenMetadata(),
  );

  useEffect(() => {
    let cancelled = false;
    void resolveTokenMetadata(contractId).then((resolved) => {
      if (!cancelled) setMetadata(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [contractId]);

  return metadata;
}

/**
 * Resolves token metadata for several contracts into a map keyed by contract ID.
 *
 * @param contractIds - Token contract addresses; duplicates are ignored.
 * @returns A map that is empty until resolution completes.
 */
export function useTokenMetadataMap(
  contractIds: readonly string[],
): ReadonlyMap<string, TokenMetadata> {
  const [byToken, setByToken] = useState<ReadonlyMap<string, TokenMetadata>>(
    () => {
      const initial = new Map<string, TokenMetadata>();
      for (const id of contractIds) {
        const cached = peekTokenMetadata(id);
        if (cached) initial.set(id, cached);
      }
      return initial;
    },
  );
  const key = Array.from(new Set(contractIds.filter(Boolean))).sort().join(",");

  useEffect(() => {
    const unique = key ? key.split(",") : [];
    if (unique.length === 0) return;
    let cancelled = false;

    void Promise.all(
      unique.map(async (id) => [id, await resolveTokenMetadata(id)] as const),
    ).then((entries) => {
      if (!cancelled) setByToken(new Map(entries));
    });

    return () => {
      cancelled = true;
    };
  }, [key]);

  return byToken;
}
