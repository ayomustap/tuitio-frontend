"use client";

// Loads runtime feature flags once on the client and exposes a hook for
// gating UI. The provider renders nothing of its own.

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  isFeatureEnabled,
  loadFeatureFlags,
  subscribeFeatureFlags,
} from "@/lib/featureFlags";

export function FeatureFlagProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void loadFeatureFlags();
  }, []);
  return <>{children}</>;
}

/** Subscribe to a feature flag; false during SSR/first render, then live. */
export function useFeatureFlag(flag: string): boolean {
  return useSyncExternalStore(
    subscribeFeatureFlags,
    () => isFeatureEnabled(flag),
    () => false,
  );
}
