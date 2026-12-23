# State management architecture

Tuitio uses **React Server Components for reads** and **direct Soroban
contract calls for writes**. There is no global client state library (no
Redux, Zustand, or React Query). Most state is either server-rendered on the
request or local to one client component.

## 1. Where state lives

| Kind of state | Location | Examples | Lifetime |
|---|---|---|---|
| **Server/read-model state** | Next.js server render (`app/*/page.tsx`) | Stats, grants, terms, institutions, activity, settlement queue | One request (`force-dynamic`, `cache: "no-store"`) |
| **Wallet connection** | React context (`components/WalletProvider.tsx`) | Connected Freighter `address`, `connecting`, `error` | Becomes the browser session; restored on mount from Freighter, not localStorage |
| **Form and filter state** | Local `useState` | Search text, status/order selects, grant form fields, pending transaction key | Lives until the component unmounts |
| **Derived/debounced state** | Local hooks | `useDebouncedValue(value, 300)`, filtered rows | Recomputes from local state |
| **Transaction progress** | Local state + timers | `TxResult` phase (`pending`/`indexed`/`timeout`), `SweepDueButton` progress and summary | Until the component unmounts |
| **Live activity feed** | Local state seeded by the server, updated by SSE | `useActivityStream` list (max 50) and status | Until unmount; reconnects with backoff |
| **Token metadata** | Module-level `Map<string, Promise<TokenMetadata>>` in `lib/token.ts` + React `cache` on the server | Symbol, decimals, name per token contract | Process lifetime; falls back to env defaults on failure |
| **Environment/config** | `lib/env.ts` (public values) and server `process.env` | API URL, RPC URL, network passphrase, contract IDs, token config | Build/runtime process lifetime |
| **URL state** | Route path only | `/grants/[id]` | Does not store filters, searches, or wallet state in query strings |
| **LocalStorage / sessionStorage** | **Not used** | — | — |

Important consequences:

- A page refresh restores wallet state from Freighter's own authorisation,
  not from browser storage owned by this app.
- Filter controls are not shareable URLs today. Changing a filter calls the
  API with query parameters; it does not update the browser address.
- Server-rendered pages do not share a cache between users. All API reads use
  `cache: "no-store"`.

## 2. Data flow

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages and components]
    Wallet[WalletProvider context]
    SSE[useActivityStream]
    Tx[TxResult poller]
  end

  subgraph NextServer["Next.js server (Vercel or self-hosted)"]
    RSC[Server Components<br/>app/**/page.tsx]
    Proxy[REST proxy<br/>app/api/[...path]]
    StreamProxy[SSE proxy<br/>app/api/stream/[...path]]
    Api[lib/api.ts<br/>server branch]
  end

  subgraph Backend["tuitio-backend (Go)"]
    REST[REST API]
    SSEServer[SSE endpoint]
    Indexer[Indexer]
  end

  subgraph Chain["Stellar / Soroban"]
    RPC[Soroban RPC]
    Registry[institution-registry]
    Escrow[tuition-escrow]
  end

  UI -->|initial HTML + props| RSC
  RSC -->|api.* server fetch<br/>cache no-store, timeout| Api
  Api --> REST
  Indexer --> REST
  Indexer --> SSEServer

  UI -->|client GET api.*<br/>relative /api/*| Proxy
  Proxy -->|fetch at request time<br/>API_URL| REST

  SSE -->|EventSource /api/stream/activity| StreamProxy
  StreamProxy --> SSEServer

  Wallet -->|address| UI
  UI -->|escrowClient / registryClient| RPC
  RPC --> Escrow
  RPC --> Registry
  UI -->|signTransaction| Freighter
  Tx -->|poll api.* through proxy| Proxy
  UI -->|router.refresh after wake/sweep| RSC
```

### Read path (API → components)

1. A server page calls `api.stats()`, `api.grants()`, `api.grant(id)`, and so
   on from `lib/api.ts`. On the server, `baseUrl()` uses `API_URL`, then
   `NEXT_PUBLIC_API_URL`, then `http://127.0.0.1:8080`. Requests have
   `cache: "no-store"` and an `AbortSignal.timeout(serverTimeoutMs)`.
2. The page passes the resulting data to client components as initial props
   (for example `<GrantsList initialGrants={grants} />`).
3. Client components that need to refetch call the same `api.*` functions.
   In the browser `baseUrl()` is `""`, so the request goes to the
   same-origin proxy `app/api/[...path]/route.ts`, which forwards to the
   backend with a timeout and returns a 502 if the backend is unavailable.
4. Token metadata is resolved separately from the REST API: server pages call
   `getTokenMetadata` (React `cache` per request), and client components call
   `useTokenMetadata` / `useTokenMetadataMap` (in-memory `Map` cache with env
   fallback while loading).

### Write path (component → chain)

1. A client component gets the wallet address from `useWallet()`.
2. It builds a typed contract client with `escrowClient` or `registryClient`
   in `lib/contracts.ts`, using `freighterSigner` to sign with Freighter.
3. It calls the contract method and `signAndSend()`. Writes go straight from
   the browser to Soroban RPC; they do not pass through the backend.
4. The returned transaction hash is shown in `TxResult`. The component
   supplies a `confirm` callback that polls the REST API until the indexed
   read model reflects the change, with backoff and a 45-second deadline.
   On success `onIndexed` reloads local data or calls `router.refresh()`.

### Live stream path

The dashboard server page renders initial activity rows. `LiveActivityFeed`
seeds `useActivityStream` with those rows, then opens a same-origin
`EventSource` to `/api/stream/activity`. The SSE proxy pipes the backend
stream without buffering. New events are parsed, de-duplicated by
`ledger-tx_hash-event`, sorted by ledger, and capped at 50. A dropped stream
reconnects with jittered exponential backoff.

### Backend recovery path

`BackendStatus` probes `/api/stats` on mount. If it fails, it shows a
"waking up" notice and polls every 5 seconds. When the probe succeeds after a
failure, it calls `router.refresh()` once to re-run server components and
replace degraded empty states with real data.

## 3. Caching and revalidation

| Layer | Policy | Reason |
|---|---|---|
| Server API fetches (`lib/api.ts`) | `cache: "no-store"`, single attempt, timeout 8s (`API_TIMEOUT_MS`) | Write-then-poll UI must not read stale data; a cold backend must fail fast instead of causing a 504 |
| Server pages | `export const dynamic = "force-dynamic"` on dashboard, grant detail, institutions, and sponsor pages | Data changes on-chain and through the indexer; no static caching |
| Browser API fetches | `cache: "no-store"`, up to 3 retries with exponential backoff (`NEXT_PUBLIC_API_RETRIES`, `NEXT_PUBLIC_API_RETRY_BASE_MS`) on network errors and 5xx/408/429; 404 and other 4xx are never retried | Recovers from cold starts and transient blips without hiding permanent errors |
| REST proxy and SSE proxy | `cache: "no-store"` at request time; target resolved from env per request; browser sees only same-origin paths | The backend URL can move without rebuilding the frontend |
| Token metadata | In-memory `Map` of promises per token contract; React `cache` per server request | Avoids repeated RPC reads for the same token; failure caches the env fallback for the process |
| Transaction confirmation | Poll `confirm()` with backoff (2s base, 1.5x, 8s cap) until indexed or 45s deadline | Indexer lags chain writes; timeout means the UI stopped waiting, not that the write failed |
| Activity stream | Append/merge in memory, max 50, jittered reconnect (1s base, 2x, 30s cap) | Bounded memory and no duplicate rows across reconnect replays |
| Next.js router cache | Refreshed explicitly with `router.refresh()` after backend wake-up and after a completed sweep; server page refresh syncs client props | Re-runs server components in place without a full reload |

There is no service-worker caching of API responses and no persisted cache.
The PWA manifest makes the app installable but the app is not offline-first.

## 4. Guidelines for new features

- **Reads:** fetch in a server component where possible and pass initial data
  to a client component. Use `lib/api.ts` so timeouts, retries, and proxy
  routing stay consistent. Do not use `fetch` directly in components.
- **Writes:** use a contract client from `lib/contracts.ts` with
  `freighterSigner`, then show `TxResult` with a `confirm` callback that
  polls the indexed API. Call `router.refresh()` or reload local data in
  `onIndexed`.
- **Forms and filters:** keep state local unless another component needs it.
  Put shared session state (like wallet) in `WalletContext` only.
- **URL state:** if you add shareable filters, put them in `searchParams`
  and read them on the server; do not add `localStorage` for business data.
- **Derived async data:** prefer a small hook with cancellation
  (`let cancelled = false`) and a scheduled effect (`setTimeout(..., 0)`)
  instead of a global cache, matching `useTokenMetadata` and `useRoleGrants`.
- **Debugging stale UI:** remember the chain is authoritative. Check the
  transaction hash on the explorer, then `GET /api/...` directly, then the
  page's confirm/reload path.
