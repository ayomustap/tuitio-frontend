// A/B testing infrastructure built on the feature flag system.
//
// An experiment is a named feature flag plus a set of variants with weights.
// When the flag is enabled, each anonymous visitor is assigned deterministically
// to one variant and the assignment is persisted. Exposures and conversions are
// sent through the analytics pipeline with `experiment` and `variant` props so
// conversion rates can be compared per cohort.

import { getAnonymousId } from "./anonymousId";
import { ANALYTICS_EVENTS, trackEvent, trackOnce, type AnalyticsProps } from "./telemetry";
import { getFlagVariant, FEATURE_FLAGS } from "./featureFlags";

export interface ExperimentVariant {
  id: string;
  weight: number;
  description?: string;
}

export interface ExperimentDefinition {
  key: string;
  flag: string;
  variants: ExperimentVariant[];
  /** Analytics event that counts as a conversion for this experiment. */
  conversionEvent: string;
  description: string;
}

export const EXPERIMENTS = {
  grantCreationFlow: {
    key: "grant_creation_flow",
    flag: FEATURE_FLAGS.grantCreationExperiment,
    variants: [
      { id: "control", weight: 50, description: "Existing single-page grant form" },
      { id: "guided", weight: 50, description: "Guided grant form with step labels" },
    ],
    conversionEvent: ANALYTICS_EVENTS.grantCreate,
    description: "Compares the standard grant creation form with a guided flow.",
  },
} as const satisfies Record<string, ExperimentDefinition>;

const STORAGE_PREFIX = "tuitio:experiment:";

export function getExperiment(key: string): ExperimentDefinition | undefined {
  return Object.values(EXPERIMENTS as Record<string, ExperimentDefinition>).find(
    (experiment) => experiment.key === key,
  );
}

export function isValidVariant(experiment: ExperimentDefinition, variant: string): boolean {
  return experiment.variants.some((candidate) => candidate.id === variant);
}

function readStoredVariant(experiment: ExperimentDefinition): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(`${STORAGE_PREFIX}${experiment.key}`);
    if (stored && isValidVariant(experiment, stored)) return stored;
  } catch {
    // Ignore storage errors.
  }
  return null;
}

function storeVariant(experiment: ExperimentDefinition, variant: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${experiment.key}`, variant);
  } catch {
    // Ignore storage errors; assignment still works for this page view.
  }
}

/**
 * Assign the visitor to a variant for the experiment, or null when the
 * experiment's feature flag is disabled for them.
 */
export function assignExperiment(key: string, userId?: string): string | null {
  const experiment = getExperiment(key);
  if (!experiment) return null;
  const id = userId ?? getAnonymousId();
  const variantIds = experiment.variants.map((variant) => variant.id);
  const assigned = getFlagVariant(experiment.flag, variantIds, id);
  if (!assigned) return null;

  const stored = readStoredVariant(experiment);
  if (stored) return stored;
  storeVariant(experiment, assigned);
  return assigned;
}

/** Record that a visitor was exposed to an experiment variant (once per session). */
export function trackExperimentExposure(
  key: string,
  variant: string,
  props?: AnalyticsProps,
): Promise<void> {
  const experiment = getExperiment(key);
  if (!experiment || !isValidVariant(experiment, variant)) return Promise.resolve();
  return trackOnce(`exposure:${key}:${variant}`, ANALYTICS_EVENTS.experimentExposure, {
    experiment: key,
    variant,
    ...props,
  });
}

/** Record a conversion attributed to the experiment and variant. */
export function trackExperimentConversion(
  key: string,
  variant: string,
  props?: AnalyticsProps,
): Promise<void> {
  const experiment = getExperiment(key);
  if (!experiment || !isValidVariant(experiment, variant)) return Promise.resolve();
  return trackEvent(experiment.conversionEvent, {
    experiment: key,
    variant,
    ...props,
  });
}
