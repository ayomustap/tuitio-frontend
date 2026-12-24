# Build pipeline performance

Target: a CI build of lint + test + `next build` in under 2 minutes.

## What was profiled

On a clean Linux runner (Node 22, pnpm 12, Next.js 16.3.4 / Turbopack):

| Step | Time |
| --- | --- |
| `pnpm install --frozen-lockfile` | ~20s cold; ~3–5s warm with pnpm store cache |
| `next build` compile (Turbopack) | ~37s cold |
| TypeScript check during build | ~11s |
| Static page generation | <1s |
| Total cold `pnpm build` | ~75s wall clock |

A cold build already meets the 2-minute target. CI was paying for cold
installs and cold Turbopack builds on every run because neither the pnpm store
nor `.next/cache` was preserved between runs.

## Changes

1. **Turbopack build cache** (`next.config.ts`):
   `experimental.turbopackFileSystemCacheForBuild: true` is set explicitly.
   Next.js 16.3 enables this by default; the explicit flag documents that CI
   depends on `.next/cache/turbopack` being restored. Subsequent builds reuse
   compilation work at function level.
2. **Cache `.next/cache` in CI** (`.github/workflows/ci.yml`):
   `actions/cache@v4` saves the directory with a key that includes the OS, the
   `pnpm-lock.yaml` hash, and a hash of the source tree. `restore-keys` falls
   back to the newest cache for the same lockfile, so a one-file edit starts
   from a warm cache instead of compiling everything again.
3. **pnpm store cache** (`.github/workflows/ci.yml`): `actions/setup-node`
   with `cache: pnpm` and `cache-dependency-path: pnpm-lock.yaml`, plus
   `pnpm install --frozen-lockfile --prefer-offline` so already-cached packages
   are not fetched from the registry.
4. **Concurrency control**: superseded workflow runs on the same branch are
   cancelled, so pushing twice does not leave two cold builds competing.
5. **Telemetry disabled**: `NEXT_TELEMETRY_DISABLED=1` avoids a network call
   during the build.
6. **SWC minification**: Next.js 16 minifies with SWC/Turbopack by default
   (`experimental.turbopackMinify` defaults to `true` for builds). The old
   `swcMinify` config option was removed in Next.js 15 and is not set. No
   `productionBrowserSourceMaps` are generated; builds stay lean.
7. **Visible build timing**: the CI build step prints the elapsed seconds so
   regressions show up in the job log.

## Measuring locally

```bash
rm -rf .next
time pnpm build      # cold
time pnpm build      # warm, uses .next/cache
```

Use `pnpm next build --experimental-cpu-prof` to write a V8 CPU profile to
`.next-profiles/` if a build regresses. Compare cold and warm times; a warm
build should reuse the Turbopack cache and finish noticeably faster than the
~75s cold build.
