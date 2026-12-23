# Security Policy

## Status: unaudited

The Tuitio contracts are **not audited**. They hold real funds on mainnet at
your own risk; everything deployed today is on Stellar **testnet**. Treat the
escrow as experimental.

## Reporting a vulnerability

Email **temieehade@gmail.com** with details and a reproduction if possible.
Please do not open public issues for vulnerabilities. You will get an
acknowledgement within 72 hours and a status update within 7 days.

## Scope

- The Soroban contracts in this repository (storage handling, authorization,
  arithmetic, cross-contract calls).
- Build and deployment scripts.
- The Next.js frontend: XSS escaping, Content Security Policy headers and
  client-side handling of API-sourced data.

## Frontend XSS controls

- All API-sourced text (institution names and countries, grant statuses, token
  symbols and activity payloads) is rendered through React text nodes and
  attributes, which escape HTML automatically.
- The app contains no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or
  `new Function` usage; a test enforces this audit.
- The block-explorer transaction hash is percent-encoded before being placed in
  an `href`.
- `next.config.ts` sends a strict Content-Security-Policy that allows only
  same-origin scripts/styles/fonts, the configured Soroban RPC origin for
  browser token-metadata reads, and no frames or objects. Development adds
  `'unsafe-eval'` only for React debugging; production does not.

Out of scope: issues in dependencies themselves (report upstream), and
compromises of keys held by deployers or users.

## Disclosure

Once a fix ships we will credit the reporter unless they prefer to remain
anonymous.
