import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { assertValidEnv, loadEnvFiles, resolveAppEnv } from "./scripts/env.mjs";
import { cacheHeaderRules } from "./lib/cacheStrategy";
import { buildCspHeader } from "./lib/csp";

const cspHeader = buildCspHeader();

// Load .env.local / .env.staging / .env.production before the build reads
// process.env, and fail fast with clear messages when required values are
// missing or malformed (#148). Deployment environment variables always win
// over env files.
const appEnv = resolveAppEnv();
loadEnvFiles({ appEnv });
if (process.env.NODE_ENV === "production" || appEnv === "staging") {
  assertValidEnv(process.env, appEnv);
}

// A new build ID per deployment gives every release a fresh URL namespace for
// HTML/RSC payloads, so CDN entries from a previous deploy cannot be reused.
const deploymentId = () =>
  process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
  process.env.GITHUB_SHA?.trim() ||
  undefined;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  generateBuildId: async () => deploymentId() ?? `build-${Date.now()}`,
  experimental: {
    // Inline the Tailwind stylesheet into the initial HTML response so the
    // first paint does not block on an extra CSS request (FCP/LCP, #145).
    inlineCss: true,
    // Group route CSS into shared chunks using the graph strategy, so each
    // route downloads closer to only the CSS it uses (#145).
    cssChunking: "graph",
    // Turbopack build cache lives in .next/cache. Enabled by default in
    // Next.js 16.3; set explicitly so CI caching always has something to reuse.
    turbopackFileSystemCacheForBuild: true,
  },
  async headers() {
    // Security headers on every route, plus the per-path CDN cache rules.
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      ...cacheHeaderRules(),
    ];
  },
};

// Source-map upload runs during `next build` when org, project and a Sentry
// auth token are configured. Without credentials the build still succeeds and
// source maps are not uploaded.
const hasSentryUpload = Boolean(
  process.env.SENTRY_ORG &&
    process.env.SENTRY_PROJECT &&
    process.env.SENTRY_AUTH_TOKEN,
);

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: {
    upload: hasSentryUpload,
    injectDebugIds: hasSentryUpload,
    delete: true,
  },
  errorHandler: (err) => {
    if (hasSentryUpload) {
      console.warn("[sentry] source map upload failed:", err.message);
    }
  },
});
