<p align="center">
  <img src="public/banner.svg" alt="Tuitio" width="480">
</p>

# Tuitio · Frontend

[![CI](https://github.com/tetedu/tuitio-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/tetedu/tuitio-frontend/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](package.json)

**Live demo:** <https://tuitio-frontend.vercel.app> (Stellar testnet, Freighter wallet)

**Next.js web app for the Tuitio protocol.** Sponsors fund tuition grants,
institutions attest completed terms, and every state change lands on-chain
through the Soroban contracts via a Freighter wallet.

## Pages

- **Dashboard** — protocol stats, grants with escrowed amounts (filterable by
  sponsor, institution and status, searchable, and sortable by newest, most
  funded or most overdue), live activity feed from the indexer.
- **Grant detail** — per-term timeline (pending → attested → released /
  disputed → refunded) with role-gated actions: the institution attests, the
  sponsor disputes or cancels, and release is permissionless once the dispute
  window closes.
- **My grants** — a sponsor's own portfolio: total committed, what is still
  in escrow, open claims, and a live countdown on every attested term, since
  objecting before that expires is the sponsor's only check on a false
  attestation.
- **Institution dashboard** — role-aware view for a registered school: what it
  is owed, which terms it can attest right now, and one-click attestation.
  Tells an unregistered wallet plainly that it is not in the registry.
- **Dispute resolution** — for whoever the escrow contract names as admin:
  every disputed term with the context to judge it, and a confirmation step
  before paying the institution or refunding the sponsor. The admin address is
  read from the contract, so the UI cannot disagree with what the contract
  will accept.
- **Institutions** — registered schools with verification status.
- **Help / FAQ** (`/help`) — plain-language explanation of escrow,
  attestation, dispute windows and the sponsor, institution and admin roles.
- **Fund a grant** — the sponsor flow: pick a verified institution, name the
  student, set per-term amount and term count; the full commitment transfers
  into escrow on submission.

The header navigation follows the connected wallet: **My grants** appears for a
sponsor, **Institution** for a registered school and **Disputes** for the escrow
admin. With no wallet connected every link is shown. On small screens the links
collapse into a menu button. A sponsor with a term ready to release sees a
notice on the dashboard and on **My grants**.

Writes go through the stellar-sdk contract `Client` with Freighter as the
signer; reads come from the [`tuitio-backend`](https://github.com/tetedu/tuitio-backend) REST API.

## Verify in 3 minutes

1. Open the **live demo**: <https://tuitio-frontend.vercel.app>. The dashboard
   loads protocol stats, grants with escrowed amounts, and a live activity feed
   from the indexer.
2. If the demo backend is waking from idle, the app shows a calm "backend
   waking up" notice and refreshes itself when the service returns — no error
   page, no hung request. Reads are bounded by a timeout, so a cold backend
   degrades to an empty state instead of a 504.
3. To act on-chain, install [Freighter](https://freighter.app), switch it to
   **Stellar testnet**, and connect. Role-gated actions (fund, attest, dispute,
   resolve) appear according to your address, and a wrong network is flagged
   before you can sign.

For a fully local demo without the hosted backend, see [Quick start](#quick-start).

## Quick start

```bash
pnpm install
cp .env.example .env.local   # point NEXT_PUBLIC_API_URL at the backend
pnpm dev
```

For an instant local demo without provisioning anything, run the backend's
devstack first (`go run ./cmd/devstack` in tuitio-backend), then this app with
`NEXT_PUBLIC_API_URL=http://localhost:8080`.

Wallet actions need the [Freighter](https://freighter.app) extension on
Stellar testnet. The wallet must hold the tuition token (wrapped XLM via the
SAC on testnet).

## Transaction safety and accessibility

- **Single-flight writes.** Every sign-and-send action (fund, attest, dispute,
  release, cancel, resolve, sweep) takes a synchronous in-flight gate and
  disables its buttons with `aria-busy` while signing or sending. A double
  click cannot submit two transactions; the gate is released after success or
  failure.
- **Keyboard-operable confirmations.** Confirmation dialogs use
  `role="dialog"` with `aria-modal`, trap Tab/Shift+Tab focus, close on Escape
  unless a transaction is in flight, and return focus to the trigger.
- **Screen-reader announcements.** Transaction progress, results
  (`submitted` / `indexed` / `timeout`) and errors are announced through
  polite `aria-live` regions, and errors use `role="alert"`.
- **Metadata memoisation.** Resolved token metadata is cached per contract in
  memory and read synchronously on mount, so repeated renders and pages do not
  re-query the token contract or flash fallback metadata.

## Tests

```bash
pnpm test
```

Vitest covers the pure `lib/` helpers, form validation edge cases (grant
creation, institution registration and admin dispute actions), the CSP header
builder, XSS escaping and source-audit checks, the `SweepDueButton` multi-batch
flow (with a mocked escrow client), the `/api/[...path]` proxy route, the PWA
manifest, and markup snapshots for every page-level component in default,
loading, error and empty states. Update the page snapshots with
`pnpm test -- -u` after intended UI changes.

The app ships a web manifest and icon set, so it can be installed as a
standalone app from a Chromium-based browser.

## Documentation

- [DEPLOYMENT.md](DEPLOYMENT.md) — Vercel configuration, environment variables,
  preview vs. production, domains, rollback, troubleshooting, and self-hosting.
- [docs/ADMIN_OPERATIONS.md](docs/ADMIN_OPERATIONS.md) — admin roles, verifying
  and suspending institutions, resolving disputes, emergency procedures, and
  security implications.
- [docs/COMPONENTS.md](docs/COMPONENTS.md) — component and hook API reference
  (props, defaults, examples, accessibility notes).
- [docs/STATE_MANAGEMENT.md](docs/STATE_MANAGEMENT.md) — where state lives, the
  API-to-component data flow, and caching/revalidation.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Vercel + Render path the live
demo runs on, the full deployment guide, a single-machine tunnel alternative,
and self-hosting instructions. See [CACHING.md](docs/CACHING.md) for the CDN
cache policy and invalidation steps, and
[BUILD_PERFORMANCE.md](docs/BUILD_PERFORMANCE.md) for CI build caching.

## Configuration

Environment configuration is validated at build time (`pnpm check-env` runs
the same check) and fails fast with a list of missing or invalid variables.
See [.env.example](.env.example): backend API URL, request timeout and retry
settings, RPC URL, network passphrase, deployed contract addresses, and the
demo token contract/symbol.

For the component tree, the server/client boundary and how data flows through
the app, see [components/README.md](components/README.md).

- `.env.local` — local overrides (copy `.env.local.example`; ignored by git)
- `.env.staging` — staging and Vercel preview deployments
- `.env.production` — production builds

`APP_ENV` (or `VERCEL_ENV`) selects the environment file. Access values through
the type-safe `env` object in `lib/env.ts`.

## PR previews

Pull requests get an automatic Vercel preview deployment with the URL posted as
a PR comment. The preview is removed when the PR is merged or closed. Setup is
described in [DEPLOYMENT.md](DEPLOYMENT.md).

## Related repositories

- [`tuitio-contract`](https://github.com/tetedu/tuitio-contract) — the Soroban contracts (Rust)
- [`tuitio-backend`](https://github.com/tetedu/tuitio-backend) — Go indexer and REST API

## Maintainers

| Name | Role | Contact |
|---|---|---|
| [temieehade-coder](https://github.com/temieehade-coder) | Maintainer | temieehade@gmail.com |

## Contributing

Issues labeled `Stellar Wave` are part of the [Drips Wave](https://www.drips.network/wave/stellar)
program and carry point values. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Apache-2.0. See [LICENSE](LICENSE).
