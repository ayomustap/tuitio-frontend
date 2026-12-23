# Deployment and infrastructure guide

This guide covers running the Tuitio frontend in production (Vercel), preview
deployments, environment variables, domains, rollback, troubleshooting, and
self-hosting.

Two supported topologies:

```
browser ──▶ frontend (Next.js) ──▶ backend (Go indexer + REST API) ──▶ Postgres
                │                        │
                └── Soroban RPC ◀────────┘   (contract writes go browser → RPC directly)
```

- **Path A: Vercel + Render** — the live demo path.
- **Path B: single machine + tunnel** — local or temporary hosting.
- **Path C: self-hosted** — any Node.js 22 host with a reverse proxy.

See [ADMIN_OPERATIONS.md](docs/ADMIN_OPERATIONS.md) for contract-specific admin
tasks and [STATE_MANAGEMENT.md](docs/STATE_MANAGEMENT.md) for how reads,
writes, and caching work.

---

## 1. Path A: Vercel + Render

### Backend on Render (~7 min)

1. Render dashboard → **New → Blueprint**, pick the `tetedu/tuitio-backend`
   repository. The included `render.yaml` provisions:
   - a web service from the Dockerfile (health check `/healthz`), and
   - a co-located free Postgres (`tuitio-db`), wired with the internal
     connection string.
2. When prompted for `START_LEDGER`, set `5104000` — a ledger just before the
   v0.2.0 contracts were deployed, so the indexer backfills their full
   history from events. (RPC keeps about 7 days of events; past that, leave it
   at 0 and run `go run ./cmd/reconcile` once to rebuild from contract state.)
   `0` starts at the chain tip and indexes only new events.
3. Deploy. The first build takes a few minutes. The API base URL is
   `https://<service>.onrender.com`.

### Vercel configuration

1. Vercel → **Add New → Project**, import `tetedu/tuitio-frontend`.
2. Framework preset: **Next.js** (auto-detected). The repository has no
   `vercel.json`; Vercel uses `package.json` and the lockfile.
3. Build settings:

   | Setting | Value | Notes |
   |---|---|---|
   | Install command | `pnpm install --frozen-lockfile` (default with pnpm lockfile) | `packageManager` pins `pnpm@12.3.4` |
   | Build command | `pnpm build` | Runs `next build` |
   | Output | Next.js default | Do not override |
   | Node version | 22.x | Matches `.github/workflows/ci.yml` |
   | Root directory | repository root | No monorepo setup |

4. Runtime: the API proxy (`app/api/[...path]`) and stream proxy
   (`app/api/stream/[...path]`) run as serverless functions. Pages that read
   the API use `export const dynamic = "force-dynamic"` and bound each
   backend request to 8 seconds by default (`API_TIMEOUT_MS`), so cold
   backend starts degrade to empty states instead of 504s. Keep
   `API_TIMEOUT_MS` below the Vercel function timeout (for example 8000 ms).
5. Environment variables: add the variables in section 3 to **Production**
   (and **Preview**, see section 4).
6. Deploy. Optional: add a custom domain (section 5).

CORS: the backend emits CORS headers only for origins listed in
`ALLOWED_ORIGINS` (comma-separated). The web app does not need CORS because it
calls the API same-origin through `/api/[...path]`. Set `ALLOWED_ORIGINS` to
your Vercel/preview domains only if other browser clients call the API
directly.

---

## 2. Environment variables

Copy `.env.example` to `.env.local` for local development. In Vercel, define
variables per environment in **Project Settings → Environment Variables**.

### Public variables (inlined at build time)

`NEXT_PUBLIC_*` variables are baked into the client bundle at build time.
Changing one requires a new deployment, not just a restart.

| Variable | Default in `lib/env.ts` | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` | Public API base URL; fallback for server fetches and proxy when `API_URL` is unset |
| `NEXT_PUBLIC_RPC_URL` | `https://soroban-testnet.stellar.org` | Soroban RPC endpoint for contract reads/writes |
| `NEXT_PUBLIC_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` | Stellar network passphrase used by Freighter signing |
| `NEXT_PUBLIC_REGISTRY_CONTRACT` | testnet `CCTZ…` | Institution registry contract ID |
| `NEXT_PUBLIC_ESCROW_CONTRACT` | testnet `CDPG…` | Tuition escrow contract ID |
| `NEXT_PUBLIC_TOKEN_CONTRACT` | testnet wrapped XLM `CDLZ…` | Default token contract for grants |
| `NEXT_PUBLIC_TOKEN_SYMBOL` | `XLM` | Fallback token symbol before metadata resolves |
| `NEXT_PUBLIC_TOKEN_DECIMALS` | `7` | Fallback token decimals; must be an integer from 0 to 38. Invalid values throw `RangeError` at startup/render |
| `NEXT_PUBLIC_EXPLORER_TX_BASE` | `https://stellar.expert/explorer/testnet/tx` | Base URL for transaction explorer links |
| `NEXT_PUBLIC_API_RETRIES` | `3` | Client-side GET retry count for transient failures |
| `NEXT_PUBLIC_API_RETRY_BASE_MS` | `300` | Base delay for client retry backoff |

### Server/runtime variables

These are read at request time and are not exposed to the browser bundle.

| Variable | Default | Purpose |
|---|---|---|
| `API_URL` | unset | Backend base URL for server-side renders, the REST proxy, and the SSE proxy. Takes precedence over `NEXT_PUBLIC_API_URL`. Empty or whitespace is treated as unset |
| `API_TIMEOUT_MS` | `8000` | Server-side fetch and proxy timeout in milliseconds. Non-positive or invalid values fall back to 8000 |

Precedence for backend URL:

1. Server render and both proxies: `API_URL` → `NEXT_PUBLIC_API_URL` →
   `http://127.0.0.1:8080`.
2. Browser `api.*` calls: always same-origin relative path (`/api/...`).

Notes:

- Never commit real secrets or private keys. This app needs no server
  secrets; all reads are public and all writes are signed by the user's
  Freighter wallet.
- An empty `NEXT_PUBLIC_TOKEN_DECIMALS=` falls back to 7. A non-numeric
  value throws during render/build. Fix the variable rather than leaving it
  invalid.
- The demo backend sleeps on Render's free tier. The frontend shows a
  "backend waking up" notice and calls `router.refresh()` when
  `/api/stats` recovers.

---

## 3. Preview vs. production deployments

| Aspect | Preview | Production |
|---|---|---|
| Trigger | Push to any non-production branch or open PR | Push/merge to `main` (or manual promote) |
| URL | Unique `*.vercel.app` preview URL per deployment | Production domain (for example `tuitio-frontend.vercel.app` or custom domain) |
| Environment variables | Preview scope | Production scope |
| Backend target | Usually a preview/staging backend or the shared demo backend | Production backend (`API_URL`) |
| Wallet network | Stellar testnet (or separate contracts if configured) | Same as configured contract IDs |

Recommendations:

- Set `NEXT_PUBLIC_*` contract and RPC values in **Preview** only for the
  network you want previews to use. If previews write to the same testnet
  contracts as production, label them clearly.
- Set `API_URL` per environment so a preview does not accidentally point at a
  production backend.
- CI (`.github/workflows/ci.yml`) runs `pnpm lint`, `pnpm test`, and
  `pnpm build` on every PR. Require it before merging.
- Vercel creates an immutable deployment for every commit. Use the
  deployment's **Promote to Production** action to ship a preview that you
  have tested, or merge to `main`.
- Because `NEXT_PUBLIC_*` values are build-time, changing a preview variable
  requires a redeploy of that preview.

---

## 4. Domain setup

1. Vercel → **Project Settings → Domains → Add**.
2. Enter the domain (for example `app.example.org` or `tuitio.example.org`).
3. Configure DNS as Vercel instructs:
   - Apex domain (`example.org`): `A` record to Vercel's IP, or use Vercel
     nameservers.
   - Subdomain (`app.example.org`): `CNAME` to
     `cname.vercel-dns.com`.
4. Wait for DNS propagation. Vercel issues and renews the TLS certificate
   automatically.
5. Set the primary domain and redirect the others (for example redirect the
   default `*.vercel.app` domain to the custom domain) in the Domains panel.
6. If you change `NEXT_PUBLIC_API_URL` to a new public origin, redeploy so the
   value is baked into the client bundle.
7. If a backend directly serves browser clients on this domain, add the
   domain to the backend's `ALLOWED_ORIGINS`. The same-origin proxy needs no
   change.
8. Update links in `README.md` and the repository homepage if the public demo
   URL changes.

---

## 5. Rollback procedures

### Frontend rollback (Vercel)

1. Open **Deployments** in the Vercel project.
2. Find the last known good deployment.
3. On its menu choose **Promote to Production** (or **Instant Rollback**).
   The alias switches immediately; no rebuild is needed.
4. If the bad change is in `main`, revert it with `git revert <sha>` and push
   so the next build matches the rolled-back state.
5. Verify:
   - Dashboard loads stats, grants, and activity.
   - `/grants/<id>` loads and actions render for the right roles.
   - `/api/stats` through the app returns the backend response, not 502.
   - `/admin` shows disputes only for the escrow admin.

### Backend / contract rollback

- The frontend is stateless, so a frontend rollback never moves funds. Chain
  state is authoritative.
- Rolling back the frontend does not undo on-chain writes. If a bad contract
  address was deployed in env, restore the previous contract ID and redeploy
  (rebuild required for `NEXT_PUBLIC_*`).
- If the backend is bad, roll back the Render deploy in the Render dashboard.
  Reads recover automatically; writes already on-chain are unaffected.
- See emergency procedures in [ADMIN_OPERATIONS.md](docs/ADMIN_OPERATIONS.md).

### Preview rollback

Delete or ignore the failing preview deployment. No production alias changes
until a deployment is promoted or `main` is pushed.

---

## 6. Troubleshooting common deployment failures

| Symptom | Likely cause | Fix |
|---|---|---|
| Build fails with `pnpm install` or lockfile error | Lockfile and `package.json` out of sync, or wrong package manager | Run `pnpm install` locally and commit `pnpm-lock.yaml`; confirm Node 22 and `pnpm@12.3.4` in Vercel settings |
| Build fails at page data collection with `RangeError: Invalid NEXT_PUBLIC_TOKEN_DECIMALS` | Invalid decimals variable | Set `NEXT_PUBLIC_TOKEN_DECIMALS` to an integer 0–38 (normally `7`) and redeploy |
| Build succeeds but app shows empty lists and a "backend waking up" banner | Backend cold, unreachable, or `API_URL` wrong | Open `<app>/api/stats`; check `API_URL` in the deployment's environment. On Render free tier allow ~30–60 s for wake-up |
| `/api/...` returns `502 {"error":"backend unavailable"}` | Server render or proxy timed out or backend down | Check backend health (`/healthz`) and `API_URL`; raise `API_TIMEOUT_MS` slightly if the backend is slow, but keep it below the function limit |
| Page returns 504 on Vercel | Backend request exceeded function time | Confirm `API_TIMEOUT_MS` is set (default 8000) and backend responds quickly; check backend cold-start time |
| Grant page shows "Page not found" for a valid grant | Backend returned 404 or backend not indexed | Only a real 404 renders not-found. Check `GET <backend>/api/grants/<id>` and the indexer `START_LEDGER`; a transient failure usually shows the error boundary instead |
| UI shows an old `NEXT_PUBLIC_*` value after changing env | Public variables are build-time | Redeploy the project after editing `NEXT_PUBLIC_*` |
| Client writes fail with "Freighter declined" or no popup | Freighter not installed, wrong network, or user rejected | Install Freighter, switch to the network matching `NEXT_PUBLIC_NETWORK_PASSPHRASE`, reconnect |
| Transactions succeed on explorer but UI stays "Submitted, waiting for indexer" | Indexer lagging or stopped | Check backend indexer logs and RPC connectivity; the transaction is on-chain regardless |
| Live activity feed says "Reconnecting…" | SSE proxy or backend stream unavailable | Check `GET <backend>/api/activity` and the stream endpoint through `/api/stream/activity`; verify host/proxy does not buffer SSE |
| Token shows wrong symbol or decimals | Metadata RPC read failed, env fallback used | Check `NEXT_PUBLIC_RPC_URL`, token contract ID, and browser console for `[tuitio] Failed to discover token metadata` |
| Hydration mismatch warning on time displays | Server and browser clocks/locales differ | Expected for locale-formatted timestamps and countdowns; report if it breaks rendering |
| Tests fail on page snapshots after UI change | Intended markup changed | Update with `pnpm test -- -u` and review the diff |

Diagnostic commands:

```bash
# Local reproduction of CI
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm build
pnpm start   # serves the production build on :3000
```

---

## 7. Self-hosting

The app is a standard Next.js 16 server. It needs Node.js 22+ and pnpm, plus
network access to the backend and Soroban RPC.

### Build and run

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start --hostname 127.0.0.1 --port 3000
```

Set environment variables in the service environment (or in `.env.local`
loaded by the process). At minimum set:

```bash
API_URL=https://your-backend.example.org
NEXT_PUBLIC_API_URL=https://your-backend.example.org
NEXT_PUBLIC_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
NEXT_PUBLIC_REGISTRY_CONTRACT=...
NEXT_PUBLIC_ESCROW_CONTRACT=...
NEXT_PUBLIC_TOKEN_CONTRACT=...
NEXT_PUBLIC_TOKEN_SYMBOL=XLM
NEXT_PUBLIC_TOKEN_DECIMALS=7
NEXT_PUBLIC_EXPLORER_TX_BASE=https://stellar.expert/explorer/testnet/tx
```

Rebuild after changing any `NEXT_PUBLIC_*` variable.

### systemd example

```ini
[Unit]
Description=Tuitio frontend
After=network.target

[Service]
Type=simple
User=tuitio
WorkingDirectory=/opt/tuitio-frontend
EnvironmentFile=/etc/tuitio/frontend.env
ExecStart=/usr/bin/pnpm start --hostname 127.0.0.1 --port 3000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### Reverse proxy

Terminate TLS at Caddy, Nginx, or a tunnel. Do not buffer the SSE route.

Caddy example:

```caddy
app.example.org {
  reverse_proxy 127.0.0.1:3000
  @sse path /api/stream/*
  reverse_proxy @sse 127.0.0.1:3000 {
    flush_interval -1
  }
}
```

Nginx notes:

- Proxy `/` to `http://127.0.0.1:3000`.
- For `/api/stream/`, set `proxy_buffering off;`, `proxy_cache off;`,
  `proxy_read_timeout 3600s;`, and `proxy_http_version 1.1;`.
- Forward `Host` and `X-Forwarded-Proto` headers.

Tunnel notes (Path B): anonymous localhost.run subdomains change on
reconnect. For stable subdomains, generate a key
(`ssh-keygen -t ed25519 -f ~/.ssh/tuitio_tunnels -N ""`), register the public
key at https://admin.localhost.run/, then connect as `plan@localhost.run`
requesting a named subdomain (`ssh -R name.lhr.life:80:localhost:3000
plan@localhost.run`). The live demo path uses `deploy/` scripts in the
working copy (`make-live.sh`, `watchdog.sh`, `stop.sh`). A reboot needs the
scripts restarted or the provided systemd user units installed.

### Docker example

The repository has no Dockerfile; this minimal one works with the existing
build:

```dockerfile
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_RPC_URL
ARG NEXT_PUBLIC_NETWORK_PASSPHRASE
ARG NEXT_PUBLIC_REGISTRY_CONTRACT
ARG NEXT_PUBLIC_ESCROW_CONTRACT
ARG NEXT_PUBLIC_TOKEN_CONTRACT
ARG NEXT_PUBLIC_TOKEN_SYMBOL
ARG NEXT_PUBLIC_TOKEN_DECIMALS
ARG NEXT_PUBLIC_EXPLORER_TX_BASE
RUN pnpm build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
EXPOSE 3000
CMD ["pnpm", "start", "--hostname", "0.0.0.0", "--port", "3000"]
```

Pass `NEXT_PUBLIC_*` values as build args (they are baked at build time);
pass `API_URL` and `API_TIMEOUT_MS` at runtime.

### Self-hosting checklist

- [ ] Node.js 22 or newer; pnpm available.
- [ ] `API_URL` points at the backend and the host can reach it.
- [ ] `NEXT_PUBLIC_*` values match the target network and are set at build.
- [ ] TLS terminates at a reverse proxy; SSE route is unbuffered.
- [ ] Process restarts automatically (systemd, Docker restart policy, etc.).
- [ ] Health check: `GET /` returns 200 and shows the dashboard or the
      backend-waking notice.
- [ ] Firewall exposes only the reverse proxy, not port 3000.

---

## 8. CI and release flow

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:

1. `pnpm install --frozen-lockfile`
2. `pnpm lint`
3. `pnpm test`
4. `pnpm build`

Required before merge: a passing CI run and one approval. Keep PRs scoped to
one issue. For docs-only changes, `pnpm test` and `pnpm build` still run to
confirm snapshots and imports stay valid.
