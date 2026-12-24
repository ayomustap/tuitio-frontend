# Observability, analytics, feature flags and experiments

## Sentry error tracking (#149)

The app uses `@sentry/nextjs` for errors and performance traces across the
browser (`instrumentation-client.ts`), Node server (`sentry.server.config.ts`)
and edge runtime (`sentry.edge.config.ts`).

Environment variables:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SENTRY_DSN` | Project DSN. Empty disables reporting. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` / `SENTRY_ENVIRONMENT` | Environment label (`production`, `preview`, …). |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | Trace sample rate in `[0, 1]`. Defaults to `0.1` in production, `1.0` elsewhere. |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Source-map upload during `next build`. Without them the build still succeeds and upload is skipped. |

Source maps are uploaded during the build by `withSentryConfig` in
`next.config.ts`, then deleted from the build output. Stack traces in Sentry
show original TypeScript source.

Expected errors are filtered before sending: wallet rejections, cancelled
signatures, "Freighter declined", and "not installed" errors. See
`lib/errorTracking.ts` and the `beforeSend` hook in each Sentry config. Error
boundaries (`app/error.tsx`, `app/global-error.tsx`) and handled transaction
failures report through `lib/errorReporting.ts`.

Alert rules are defined in `sentry/alert-rules.json`. Create them in
Sentry → Alerts (or through the Sentry API) for the project: one for new error
issues and error spikes, and metric alerts for p95 transaction duration and LCP
performance regressions.

## Privacy-respecting analytics (#150)

`lib/analytics.ts` sends events to the Plausible Events API. It uses no
cookies, no cross-site identifiers, and no personal data. Calls are no-ops when
`NEXT_PUBLIC_PLAUSIBLE_DOMAIN` is empty or when the browser sends Do Not Track
or Global Privacy Control.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Site domain registered in Plausible. Empty disables analytics. |
| `NEXT_PUBLIC_PLAUSIBLE_HOST` | Plausible host, default `https://plausible.io`. |

Tracked events: `page_view` (on every route change), `wallet_connect` /
`wallet_connect_failed`, `grant_create` / `grant_create_failed`, `attestation`
/ `attestation_failed`, `grant_action`, `sweep` / `sweep_failed`,
`experiment_exposure`.

## Feature flags (#151)

`lib/featureFlags.ts` supports two sources, merged with remote taking
precedence:

- `NEXT_PUBLIC_FEATURE_FLAGS`: comma-separated `name`, `name=on|off`, or
  `name=50` (percent rollout). Example:
  `NEXT_PUBLIC_FEATURE_FLAGS=experiment_grant_creation_flow=50,new_admin=off`
- `NEXT_PUBLIC_FEATURE_FLAGS_URL`: JSON `{ "flags": { ... } }` fetched at
  runtime, cached for 5 minutes in `localStorage`. Roll back a feature by
  changing this document, without a redeploy. Fetch failures keep the previous
  flags.

A flag can be a boolean, a percentage rollout, or an object
`{ "enabled": true, "rolloutPercent": 50, "variants": { "control": 50, "guided": 50 } }`.
Bucketing is deterministic per anonymous browser id (`lib/anonymousId.ts`).

Use `useFeatureFlag("flag_name")` in client components, or
`isFeatureEnabled("flag_name")` outside React.

## A/B testing (#152)

`lib/experiments.ts` builds on feature flags. Each experiment has a flag,
weighted variants, and a conversion event. `components/useExperiment.ts` assigns
the visitor after mount, persists the variant, records an `experiment_exposure`
event once per session, and exposes `trackConversion` to send the conversion
event with `experiment` and `variant` props.

The first experiment is `grant_creation_flow` (`control` vs `guided`), gated by
`experiment_grant_creation_flow`. Enable it with
`NEXT_PUBLIC_FEATURE_FLAGS=experiment_grant_creation_flow=100` (or a rollout
percentage) and compare `grant_create` conversion rates per variant in the
analytics dashboard.
