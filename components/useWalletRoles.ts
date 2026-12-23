"use client";

// Detects the connected wallet's roles (sponsor / institution / admin) for the
// role-aware navigation. The decision logic lives in `lib/nav.ts`; this hook
// only wires it to the live data sources and the connected address.

import { useEffect, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { api } from "@/lib/api";
import { escrowClient } from "@/lib/contracts";
import { env } from "@/lib/env";
import { detectRoles, type Role } from "@/lib/nav";

/// Returns the connected wallet's roles, or null while no wallet is connected
/// (the signal the navigation reads as "show everything"). Detection runs off
/// the backend read model plus a read-only escrow simulation for the admin
/// check, and every probe fails closed, so a slow or down backend simply means
/// the baseline links.
export function useWalletRoles(): ReadonlySet<Role> | null {
  const { address } = useWallet();
  const [roles, setRoles] = useState<ReadonlySet<Role> | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Scheduled rather than run inline so no state update is synchronous with
    // the effect body, matching the other data hooks here.
    const id = setTimeout(() => {
      if (!address) {
        if (!cancelled) setRoles(null);
        return;
      }
      void detectRoles(address, {
        grants: (filters) => api.grants(filters),
        institution: (a) => api.institution(a),
        isAdmin: async (a) => {
          const client = await escrowClient(
            a,
            freighterSigner(env.networkPassphrase, a),
          );
          // get_config is simulated, so this costs nothing and never prompts
          // Freighter to sign.
          const tx = await client.get_config();
          return tx.result.admin === a;
        },
      }).then((detected) => {
        if (!cancelled) setRoles(detected);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [address]);

  return roles;
}
