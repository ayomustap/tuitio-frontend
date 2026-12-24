"use client";

// React binding for the A/B experiment infrastructure. Assigns a variant after
// mount (avoiding SSR/client markup mismatches), records the exposure once, and
// re-evaluates when runtime feature flags change.

import { useCallback, useEffect, useState } from "react";
import { trackEvent, type AnalyticsProps } from "@/lib/telemetry";
import {
  assignExperiment,
  getExperiment,
  trackExperimentConversion,
  trackExperimentExposure,
} from "@/lib/experiments";
import { subscribeFeatureFlags } from "@/lib/featureFlags";

export interface ExperimentHook {
  /** Active variant id; falls back to "control" when the flag is off. */
  variant: string;
  /** True when the visitor was actually assigned by an enabled flag. */
  assigned: boolean;
  /** Track a conversion for this experiment (or a plain event when disabled). */
  trackConversion: (props?: AnalyticsProps) => void;
}

export function useExperiment(key: string): ExperimentHook {
  const experiment = getExperiment(key);
  const [variant, setVariant] = useState<string | null>(null);

  useEffect(() => {
    if (!experiment) return;
    const apply = () => {
      const assigned = assignExperiment(key);
      setVariant(assigned);
      if (assigned) {
        void trackExperimentExposure(key, assigned);
      }
    };
    // Defer the first read to avoid a synchronous state update in the effect.
    const id = setTimeout(apply, 0);
    const unsubscribe = subscribeFeatureFlags(apply);
    return () => {
      clearTimeout(id);
      unsubscribe();
    };
  }, [key, experiment]);

  const trackConversion = useCallback(
    (props?: AnalyticsProps) => {
      if (!experiment) return;
      if (variant) {
        void trackExperimentConversion(key, variant, props);
      } else {
        void trackEvent(experiment.conversionEvent, props);
      }
    },
    [key, experiment, variant],
  );

  return {
    variant: variant ?? "control",
    assigned: variant !== null,
    trackConversion,
  };
}
