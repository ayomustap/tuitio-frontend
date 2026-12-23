# Component API reference

Every reusable UI component lives in `components/`. The source files contain
JSDoc blocks with the same props, defaults, and accessibility notes, so the
reference stays next to the code.

Conventions:

- Components without `"use client"` are Server Components and cannot use
  hooks or browser APIs.
- Amounts are integer token amounts in the token's smallest unit where the
  prop is named `amount` (for example `term_amount`, `locked_amount`).
- Addresses and hashes are shown with `shortAddress()` and include a
  `CopyButton` where the full value matters.
- Interactive elements use native buttons and inputs with accessible names.

## Summary

| Component | Type | Purpose |
|---|---|---|
| `ActivityFeed` | Client | Renders a list of indexed activity rows |
| `AdminPanel` | Client | Dispute resolution for the escrow admin |
| `BackendStatus` | Client | Shows a "waking up" notice while the backend is unreachable |
| `CopyButton` | Client | Copies a value to the clipboard with confirmation |
| `CreateGrantForm` | Client | Sponsor form to fund a new grant |
| `DisputeWindow` | Client | Live countdown to the end of a dispute window |
| `GrantActions` | Client | Role-gated actions on the current term |
| `GrantRow` | Server | Fetches token metadata and renders `GrantRowView` |
| `GrantRowView` | Presentational | Grant row with amount, term count, sponsor, escrow |
| `GrantsList` | Client | Filterable, sortable, searchable grant list |
| `InstitutionDashboard` | Client | Institution view: status, owed totals, attest actions |
| `InstitutionsList` | Client | Searchable list of registered institutions |
| `LiveActivityFeed` | Client | SSE-backed live wrapper around `ActivityFeed` |
| `RoleGrants` | Client hook + components | Shared sponsor/institution grant loading and cards |
| `SearchInput` | Client | Controlled search input |
| `SettlementQueue` | Server | Lists due terms and mounts `SweepDueButton` |
| `SponsorPortfolio` | Client | Sponsor totals, open claims, and grant search |
| `StatCard` | Presentational | Label and numeric value card |
| `SweepDueButton` | Client | Batched permissionless settlement of due terms |
| `TermsTimeline` | Presentational | Ordered term status timeline |
| `TokenAmount` / `TokenLogo` / `TokenSymbol` | Presentational | Shared token logo, symbol, and formatted amount |
| `TxResult` | Client | Transaction hash link, copy, and indexer confirmation status |
| `WalletButton` | Client | Connect button or connected address badge |
| `WalletProvider` | Client context | Holds the connected wallet address and signer helpers |
| `useActivityStream` | Client hook | SSE subscription with reconnect and merge |
| `useTokenMetadata` / `useTokenMetadataMap` | Client hooks | Resolve token metadata with fallback |

---

## `ActivityFeed`

Renders indexed activity rows with human-readable event labels, ledger
number, truncated transaction hash, and copy button.

```tsx
<ActivityFeed activity={activity} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `activity` | `Activity[]` | required | Rows to display, normally from `api.activity()` or the SSE stream |

**Accessibility:** uses a semantic `<ul>` and `<li>` list. Copy buttons have
labels such as "Copy transaction hash". Empty state text is rendered as a
paragraph. Amounts use `TokenAmount`.

## `AdminPanel`

Dispute resolution panel for the escrow admin. Reads the admin address from
`get_config()` on the escrow contract, lists disputed terms, and requires an
inline confirmation before resolving.

```tsx
<AdminPanel />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| — | — | — | No props |

**Accessibility:** connect and action buttons are native `<button>` elements
with visible text. Errors use red text; confirmation copy states that the
action is final. Copy buttons have labels for sponsor and institution
addresses.

## `BackendStatus`

Probes `/api/stats` on mount. When the backend is unreachable, it shows a
status banner and polls every 5 seconds. After recovery it calls
`router.refresh()` once.

```tsx
<BackendStatus />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| — | — | — | No props |

**Accessibility:** the banner uses `role="status"` and `aria-live="polite"`.
It renders nothing when the backend is reachable.

## `CopyButton`

Copies `value` to the clipboard. Shows "Copied" for 1.5 seconds. Falls back
to a hidden textarea and `document.execCommand("copy")` when the async
clipboard API is unavailable.

```tsx
<CopyButton value={address} label="Copy sponsor address" />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` | `string` | required | Text to copy |
| `label` | `string` | `"Copy"` | Accessible name and title before copying |
| `className` | `string` | built-in small button classes | Override styling |

**Accessibility:** `aria-label` and `title` change to "Copied" after a
successful copy. The button text changes from "Copy" to "Copied".

## `CreateGrantForm`

Sponsor form. Loads verified institutions from the API, validates amount and
term count, shows the total commitment, and submits `create_grant` to the
escrow contract. Requires a connected wallet.

```tsx
<CreateGrantForm />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| — | — | — | No props |

Defaults: amount per term `"50"`, number of terms `"3"`.

**Accessibility:** every input has a visible `<label>` and `required` where
applicable. The submit button shows progress text and is disabled while
pending. Errors and success messages are plain text. The student address
input has a helper description.

## `DisputeWindow`

Shows a live countdown to `releaseAfter` (Unix seconds). Updates every 30
seconds after mount. Shows "window closed — releasable" once the time has
passed. Returns `null` when `releaseAfter` is zero.

```tsx
<DisputeWindow releaseAfter={term.release_after} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `releaseAfter` | `number` | required | Unix timestamp, in seconds, when the dispute window closes |

**Accessibility:** countdown text is plain visible text. The clock starts
after mount so server and client markup match. It does not announce every
tick.

## `GrantActions`

Role-gated actions for a grant's current term. The sponsor can dispute an
attested term or cancel while pending. The institution can attest a pending
term. Release is available to any connected wallet once the window closes.
Disputed terms link to `/admin` for the escrow admin.

```tsx
<GrantActions grant={grant} terms={terms} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `grant` | `Grant` | required | Grant record |
| `terms` | `Term[]` | required | All terms for the grant, indexed by `term_index` |

**Accessibility:** all actions are native buttons with visible labels and
disabled states while signing. Help text explains when an action is
unavailable. `DisputeWindow` is shown for attested terms.

## `GrantRow`

Async Server Component. Resolves token metadata for `grant.token` and
renders `GrantRowView`.

```tsx
<GrantRow grant={grant} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `grant` | `Grant` | required | Grant to display |

Server components that render many rows should prefer resolving token
metadata once and using `GrantRowView` directly.

## `GrantRowView`

Presentational grant row shared by server and client lists. Includes a link
to the grant detail page, status badge, per-term amount, settled/total count,
sponsor address, and amount in escrow.

```tsx
<GrantRowView grant={grant} token={{ symbol: "XLM", decimals: 7 }} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `grant` | `Grant` | required | Grant record |
| `token` | `Pick<TokenMetadata, "symbol" \| "decimals">` | required | Token display metadata |

**Accessibility:** uses a `<dl>` for labelled fields. The grant link has
visible text. The sponsor copy button is labelled "Copy sponsor address".

## `GrantsList`

Client list with server-filtered sponsor, institution, status, and sort
controls, plus debounced local free-text search. Seed it from a server render
with `initialGrants`.

```tsx
<GrantsList initialGrants={grants} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `initialGrants` | `Grant[]` | required | Initial rows from the server page |

Defaults: debounce 300 ms; sort order `DEFAULT_GRANT_SORT` (`"newest"`);
status `""` (all).

**Accessibility:** all inputs and selects have `aria-label`. `SearchInput`
is labelled "Search grants". Loading and error states are text. Filter
controls are keyboard operable native controls.

## `InstitutionDashboard`

Role-aware client dashboard for a registered institution. Shows verification
status, payout address, totals, attestable terms with an "Attest term"
button, and all grants naming the institution. Shows a clear message if the
connected wallet is not registered.

```tsx
<InstitutionDashboard />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| — | — | — | No props |

**Accessibility:** connect and attest buttons are native buttons with
disabled states. Status is shown as visible text as well as colour. Copy
buttons have labels for payout and institution addresses.

## `InstitutionsList`

Client list of registered institutions with a debounced search over name,
country, address, payout, and status. The server page passes the full list.

```tsx
<InstitutionsList institutions={institutions} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `institutions` | `Institution[]` | required | Institutions from `api.institutions()` |

Default debounce: 300 ms.

**Accessibility:** the search input is labelled "Search institutions".
Status badges show the status text, not only colour. Address and payout copy
buttons have descriptive labels. Uses a `<dl>` for fields.

## `LiveActivityFeed`

Client wrapper around `ActivityFeed`. Seeds from `initialActivity`, subscribes
to the SSE stream through `useActivityStream`, and shows a connection status
dot with text ("Connecting…", "Live", "Reconnecting…").

```tsx
<LiveActivityFeed initialActivity={activity} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `initialActivity` | `Activity[]` | required | Server-rendered activity rows used as the initial list |

**Accessibility:** status text accompanies the colour dot; the dot is
`aria-hidden`.

## `RoleGrants`

Shared client module exporting a hook and a card component.

### `useRoleGrants(role, address)`

Loads grants for the connected sponsor or institution, including terms.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `role` | `"sponsor" \| "institution"` | required | Which API filter to apply |
| `address` | `string \| null` | required | Connected wallet address; no request when null |

Returns `{ rows: GrantWithTerms[] | null, error: string | null, reload: () => Promise<void> }`.

### `GrantCard`

| Prop | Type | Default | Description |
|---|---|---|---|
| `row` | `GrantWithTerms` | required | Grant and its terms |
| `highlight` | `(term: Term) => boolean` | undefined | Marks terms that need attention |

**Accessibility:** uses native links and a `<dl>`. Highlighted terms are
listed as text ("Term N needs your attention"), not by colour alone.

## `SearchInput`

Controlled search box. Debouncing belongs in the consumer via
`useDebouncedValue`.

```tsx
<SearchInput value={query} onChange={setQuery} label="Search grants" />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` | `string` | required | Current input value |
| `onChange` | `(value: string) => void` | required | Called on each change |
| `label` | `string` | required | Accessible name (`aria-label`) |
| `placeholder` | `string` | undefined | Placeholder text |

**Accessibility:** `type="search"` with a required `label` mapped to
`aria-label`.

## `SettlementQueue`

Async Server Component. Lists grants whose current term is due and mounts
`SweepDueButton` with their IDs. Resolves token metadata per row.

```tsx
<SettlementQueue due={due} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `due` | `DueTerm[]` | required | Due terms from `api.dueGrants()` |

**Accessibility:** uses a semantic list. Links have visible grant text.
Copy buttons are labelled for institution addresses. Empty state is a
paragraph.

## `SponsorPortfolio`

Client view for a sponsor. Shows totals (grants, committed, in escrow, open
claims), a debounced search, and grant cards with dispute-window countdowns.

```tsx
<SponsorPortfolio />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| — | — | — | No props |

Default debounce: 300 ms.

**Accessibility:** search input is labelled "Search your grants". Totals are
visible text. Connect button is a native button. Empty states are text.

## `StatCard`

Presentational stat card.

```tsx
<StatCard label="Grants" value={stats.grants_total} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` | `string` | required | Caption under the value |
| `value` | `string \| number` | required | Main value |

**Accessibility:** plain text; no interactive elements. Tabular numbers are
used for values.

## `SweepDueButton`

Permissionless settlement button. Splits due grant IDs into batches of 20
(`MAX_SWEEP_BATCH`), signs each `sweep` transaction with Freighter, shows
progress, and summarises settled/skipped counts with explorer links.

```tsx
<SweepDueButton initialDueGrantIds={[3, 7]} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `initialDueGrantIds` | `number[]` | `[]` | Grant IDs known to be due; refreshed from the API on mount |

**Accessibility:** buttons use native elements and state progress in text.
Explorer links open in a new tab with `rel="noreferrer"`. Errors and summary
counts are plain text.

## `TermsTimeline`

Ordered list of terms with status badge and attestation/release timestamps.

```tsx
<TermsTimeline terms={terms} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `terms` | `Term[]` | required | Terms in index order |

**Accessibility:** uses a semantic `<ol>` and `<li>` list. Status text is
shown next to a colour badge.

## `TokenLogo`, `TokenSymbol`, `TokenAmount`

Shared token rendering.

```tsx
<TokenLogo symbol="XLM" />
<TokenSymbol metadata={{ symbol: "XLM" }} />
<TokenAmount amount={termAmount} metadata={token} />
```

### `TokenLogo`

| Prop | Type | Default | Description |
|---|---|---|---|
| `symbol` | `string` | required | Token ticker; first letter is drawn in a coloured circle |
| `className` | `string` | `"h-3.5 w-3.5"` | Size/utility classes |

**Accessibility:** the logo is `aria-hidden`; the symbol is shown as text
beside it.

### `TokenSymbol`

| Prop | Type | Default | Description |
|---|---|---|---|
| `metadata` | `Pick<TokenMetadata, "symbol">` | required | Token metadata |

### `TokenAmount`

| Prop | Type | Default | Description |
|---|---|---|---|
| `amount` | `number` | required | Smallest-unit integer amount |
| `metadata` | `Pick<TokenMetadata, "symbol" \| "decimals">` | required | Token metadata |
| `className` | `string` | `""` | Extra classes |

**Accessibility:** amount text is rendered with the symbol; the logo is
decorative.

## `TxResult`

Shows a submitted transaction hash, an explorer link, a copy button, and the
indexer confirmation phase. Polls `confirm()` with backoff until it returns
true or 45 seconds pass (`TX_CONFIRM_DEADLINE_MS`).

```tsx
<TxResult hash={hash} confirm={async () => true} onIndexed={reload} />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `hash` | `string` | required | Transaction hash |
| `confirm` | `() => Promise<boolean>` | undefined | Poll until the indexer reflects the write; no polling if omitted |
| `onIndexed` | `() => void` | undefined | Called once when `confirm()` first returns true |

**Accessibility:** phase text is visible ("pending", "confirmed and indexed",
or timeout); a spinner is paired with text. The hash link opens in a new tab
with `rel="noreferrer"`. Copy button is labelled "Copy transaction hash".

## `WalletButton`

Connect button, or a badge showing the shortened connected address with a
copy button.

```tsx
<WalletButton />
```

| Prop | Type | Default | Description |
|---|---|---|---|
| — | — | — | No props |

**Accessibility:** native button with text "Connect Freighter" and disabled
state while connecting. The connected address has a labelled copy button.
Errors are shown as text.

## `WalletProvider`, `useWallet`, `freighterSigner`

Client context and helpers for Freighter.

### `WalletProvider`

Wraps the app in `app/layout.tsx`. Restores an already-authorised address on
mount using `freighterApi.isConnected()` and `getAddress()`. Does not persist
anything in localStorage.

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | required | App subtree |

### `useWallet()`

Returns `{ address: string | null, connecting: boolean, error: string | null, connect: () => Promise<void> }`.

### `freighterSigner(networkPassphrase, address)`

Returns a signer function shaped for the `stellar-sdk` contract client. It
calls `freighterApi.signTransaction` and throws if the user declines or no
signed XDR is returned.

## `useActivityStream(initial, path?)`

Subscribes to the activity SSE stream. Seeds from `initial`, reconnects with
jittered backoff, merges de-duplicated rows newest-first, and caps the list
at 50. Returns `{ activity, status }` where `status` is `"connecting"`,
`"live"`, or `"reconnecting"`.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `initial` | `Activity[]` | required | Initial server-rendered activity rows |
| `path` | `string` | `ACTIVITY_STREAM_PATH` (`/api/stream/activity`) | SSE endpoint |

## `useTokenMetadata(contractId)` and `useTokenMetadataMap(contractIds)`

Resolve token metadata from the contract with env fallback.

| Hook | Parameter | Returns |
|---|---|---|
| `useTokenMetadata` | `contractId: string` | `TokenMetadata` (`{ name, symbol, decimals }`); env fallback on first render, then resolved value |
| `useTokenMetadataMap` | `contractIds: readonly string[]` | `ReadonlyMap<string, TokenMetadata>` keyed by contract ID |

Both hooks cancel state updates after unmount and resolve through the
in-memory cache in `lib/token.ts`.
