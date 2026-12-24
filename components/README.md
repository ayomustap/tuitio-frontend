# Frontend components and data flow

This guide explains how the Next.js app is put together: the component tree,
where the server/client boundary sits, and how data moves from the backend API
and the Soroban contracts into pages.

## App shell and component tree

```
app/layout.tsx (server)
├── WalletProvider (client)          connected Freighter address + connect()
│   ├── TestnetBanner (client)       dismissible non-mainnet warning
│   ├── BackendStatus (client)       backend wake-up / health notice
│   ├── header nav + WalletButton
│   └── <main>{page}</main>
```

Every page lives under `app/` and is a server component by default. It renders
shared pieces from `components/` and passes plain data down.

| Page | Route | Role |
| --- | --- | --- |
| Dashboard | `/` | Protocol stats, grants, settlement queue, live activity |
| Institutions | `/institutions` | Registered schools and verification status |
| Fund a grant | `/sponsor` | Sponsor creates a grant (`CreateGrantForm`) |
| My grants | `/portfolio` | Sponsor's own grants (`SponsorPortfolio`) |
| Institution | `/institution` | Registered school view (`InstitutionDashboard`) |
| Disputes | `/admin` | Escrow-admin dispute resolution (`AdminPanel`) |
| Grant detail | `/grants/[id]` | Per-term timeline and role-gated actions |

Component groups:

- **Read-only display:** `StatCard`, `GrantRow`, `InstitutionsList`,
  `TermsTimeline`, `DisputeWindow`, `ActivityFeed`, `LiveActivityFeed`.
- **Role-aware views:** `RoleGrants`, `SponsorPortfolio`,
  `InstitutionDashboard`, `SettlementQueue`.
- **Writes (client):** `CreateGrantForm`, `GrantActions`, `AdminPanel`,
  `SweepDueButton`. All go through `WalletProvider`'s `freighterSigner`.
- **Feedback:** `TxResult` (transaction phase and explorer link),
  `BackendStatus`, `TestnetBanner`.

## Server/client boundary

- **Server components** (`app/**/page.tsx`, `app/layout.tsx`) call the backend
  API with `lib/api.ts` and render HTML. They never touch Freighter.
- **Client components** (`"use client"` files in `components/`) handle wallet
  state, writes, polling and local UI state.
- Environment settings are read through `lib/env.ts`, the single source of
  defaults for all `NEXT_PUBLIC_*` variables. Runtime-only values
  (`API_URL`, `API_TIMEOUT_MS`) are read by the proxy routes and server fetch
  path.

## Data flow

### Reads: backend REST API

```
server component ──▶ lib/api.ts ──▶ tuitio-backend /api/*
browser component ──▶ lib/api.ts ──▶ same-origin /api/[...path] proxy ──▶ tuitio-backend
live feed ──▶ lib/activityStream.ts ──▶ /api/stream/[...path] proxy ──▶ SSE
```

- `lib/api.ts` unwraps the backend's `{ items, next_cursor }` list envelope
  and bounds server-side reads with `API_TIMEOUT_MS`.
- The browser uses same-origin proxy routes (`app/api/[...path]/route.ts` and
  `app/api/stream/[...path]/route.ts`) so the backend URL can change without a
  rebuild. The proxy target is read from `API_URL` or `NEXT_PUBLIC_API_URL` at
  request time.
- Client reads retry transient failures (`lib/backoff.ts`) using
  `NEXT_PUBLIC_API_RETRIES` and `NEXT_PUBLIC_API_RETRY_BASE_MS`.

### Writes: Soroban contracts

```
form/button ──▶ contract client (lib/contracts.ts) ──▶ Freighter signer
             ──▶ Soroban RPC (NEXT_PUBLIC_RPC_URL)
             ──▶ TxResult polls backend until the indexer catches up
```

- `lib/contracts.ts` builds typed clients with `@stellar/stellar-sdk` using
  `env.registryContract` / `env.escrowContract` and the active address.
- `WalletProvider.freighterSigner` requests signatures from Freighter.
  Failures are classified by `lib/walletErrors.ts` into actionable messages
  (locked wallet, rejected signature, wrong network, missing extension).
- After submission, `TxResult` polls a `confirm` callback until the indexed
  read model reflects the change.

### Shared helpers

- `lib/token.ts` — token amount formatting and conversion to stroops.
- `lib/format.ts` — address shortening and timestamp formatting.
- `lib/health.ts` — backend health state for `BackendStatus`.
- `lib/network.ts` — testnet detection and banner dismissal persistence.
- `lib/search.ts`, `lib/debounce.ts`, `lib/useDebouncedValue.ts` — filtering.

## Environment variables

See `.env.example` for every variable, its purpose, and its default.
