# CDN and cache strategy

Tuitio sits behind a CDN (Vercel's edge network for the live demo, or any
reverse proxy that honours `Cache-Control`). The cache policy lives in
[`lib/cacheStrategy.ts`](../lib/cacheStrategy.ts) and is applied in two places:

- `next.config.ts` `headers()` applies the rules to every response.
- `app/api/[...path]/route.ts` and `app/api/stream/[...path]/route.ts` set the
  same constants on the proxy responses they build.

## Cache classes

| Content | Path | `Cache-Control` | Why |
| --- | --- | --- | --- |
| Hashed build assets | `/_next/static/*` | `public, max-age=31536000, immutable` | File names contain a content hash. A new deploy changes the URL. |
| HTML pages | `/`, `/grants/*`, `/institutions`, `/portfolio`, `/institution`, `/admin`, `/sponsor`, `/help/*` | `public, max-age=0, s-maxage=30, stale-while-revalidate=60` | Shared CDN copy is fresh for 30 seconds and can serve stale for up to 60 seconds while it refreshes. Browsers always revalidate. |
| REST API proxy | `/api/*` | `no-store, max-age=0, must-revalidate` | Read-only chain data changes each ledger, and error responses must not be cached. |
| SSE stream proxy | `/api/stream/*` | `no-cache, no-transform` | Events must arrive as produced, with no buffering or compression transform. |
| Icons and public SVG files | `/icons/*`, `/*.svg` | `public, max-age=86400, stale-while-revalidate=604800` | Stable file names. Cache for a day and refresh in the background for a week. |
| Web manifest | `/manifest.webmanifest` | `public, max-age=3600, stale-while-revalidate=86400` | Rarely changes and is not content-hashed. |

Rules are listed explicitly in `cacheHeaderRules()`: HTML routes, then
`/api/stream`, `/api`, public assets and the manifest. There is deliberately
no `/:path*` catch-all, because it would also match `/_next/static/*` and
override Next.js's built-in immutable header for hashed build assets. Next.js
applies later matching rules over earlier ones for the same header key.

## Deployment invalidation

`next.config.ts` sets `generateBuildId` from the deploy commit SHA
(`VERCEL_GIT_COMMIT_SHA`, then `GITHUB_SHA`), falling back to a timestamp
outside those platforms. Every deploy therefore has a new build ID, and every
HTML page it serves references new hashed `/_next/static/*` URLs.

What this means for each cache class after a deploy:

1. **Hashed assets** are immutable and never need a purge. The new HTML points
   at new file names; the old files can stay in the CDN cache until they
   expire.
2. **HTML pages** pick up the new build within at most `s-maxage` (30s).
   The CDN may serve a stale page for up to another 60s while it revalidates,
   then replaces it with the new HTML. To make a critical fix immediate, purge
   the HTML paths in the CDN dashboard or wait 30 seconds.
3. **API responses** are never stored at the CDN or browser, so they are
   always current.
4. **Public assets with stable names** (icons, SVG files, manifest) can take
   up to a day to refresh in browsers. If you replace one with the same file
   name, change the name or purge it in the CDN; otherwise expect the old file
   to persist for up to `max-age`.

On Vercel, each deployment gets its own immutable URLs and the production
alias moves atomically to the new deployment, so HTML and hashed assets are
consistent without a manual purge. On a self-hosted CDN, purge HTML paths on
deploy and keep the TTLs above.

## Verify headers on a deployment

Build and start the app locally:

```bash
pnpm build
pnpm start
pnpm verify:cache http://localhost:3000
```

Or check the live deployment:

```bash
pnpm verify:cache https://tuitio-frontend.vercel.app
```

The script fetches `/`, a hashed asset referenced by the HTML, `/icons/icon-192.png`,
`/manifest.webmanifest`, and `/api/stats`, and fails if any `Cache-Control`
value differs from this policy. Run it after a deploy to confirm the CDN
passes headers through unchanged. You can also inspect a single response with:

```bash
curl -sI https://tuitio-frontend.vercel.app/ | grep -i cache-control
```

To verify invalidation on a deploy:

1. Fetch `/` and note the `/_next/static/...` script URL and the `etag` or
   build ID in the HTML.
2. Deploy a change that touches a page (for example, a footer text edit).
3. Fetch `/` again. The hashed asset URL or build ID must differ, and the
   new HTML must reference the new asset.
4. Request the old hashed asset URL. It may still return from cache with
   `immutable`, which is safe; the new HTML never references it.
5. Request `/` twice within 30 seconds, then once after 30 seconds. The HTML
   changes to the new deployment after the shared cache expires (or
   immediately if the CDN purges HTML on deploy).
