# Admin operations guide

This guide covers every administrative action in the Tuitio protocol, what
the frontend exposes, how to run each task, and the security implications of
each action.

> **Status:** the contracts are unaudited and currently deployed on Stellar
> testnet only. Treat every admin key as a high-value key even on testnet.

## 1. Roles and keys

Tuitio deliberately splits administration across separate keys so that no
single key can both admit an institution and settle claims against it.

| Role | Contract | Held by | Powers |
|---|---|---|---|
| **Registry admin** | `institution-registry` | One Stellar account | `verify`, `suspend`, `propose_admin`, `cancel_admin_proposal` |
| **Escrow admin** | `tuition-escrow` | A different Stellar account | `resolve_dispute` |
| **Institution admin** | `institution-registry` | The institution's own registered account | `register`, `update_payout` |
| **Sponsor** | `tuition-escrow` | Grant creator | `create_grant`, `dispute_term`, `cancel_grant` |

The deployed addresses are configured in `.env`:

```bash
NEXT_PUBLIC_REGISTRY_CONTRACT=CCTZVSPMIYEA4X2Z6UP5IPIO2HBIZWHLV37OUDBV32YUCP64JNIPBCPO
NEXT_PUBLIC_ESCROW_CONTRACT=CDPGTHO2O7LTURTJF7L7ZZZTZCXPNABAPGVRDMBYIJ737R6O3DOPWJ34
```

Read the current admins directly from the contracts:

```bash
# Registry admin (and any pending handover)
stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
  --source-account <read-only-key> --network testnet -- admin
stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
  --source-account <read-only-key> -- network testnet -- pending_admin

# Escrow config: admin, registry, dispute_window (seconds)
stellar contract invoke --id "$NEXT_PUBLIC_ESCROW_CONTRACT" \
  --source-account <read-only-key> --network testnet -- get_config
```

The frontend never hardcodes an admin address. The `/admin` page reads
`get_config().admin` from the escrow contract, so the UI cannot disagree with
what the contract will accept.

### What the frontend exposes today

| Action | Frontend UI | Alternative |
|---|---|---|
| Resolve a dispute | `/admin` (Dispute resolution page) | Stellar CLI `resolve_dispute` |
| Verify or suspend an institution | Not exposed | Stellar CLI on `institution-registry` |
| Admin handover | Not exposed | Stellar CLI `propose_admin` / `accept_admin` |
| Circuit breaker / global pause | Not implemented in the deployed contracts | Registry suspension + sponsor dispute |
| Protocol fees | Not implemented in the deployed contracts | None (no fee parameter exists) |

Do not expect an admin button for actions that have no frontend surface. Use
the CLI runbooks below and confirm the result on the `/institutions` page and
in the activity feed.

## 2. Verifying and suspending institutions

Registration is permissionless: any address can call `register`, and the
record starts as `Pending`. A `Pending` or `Suspended` institution cannot be
named in a new grant. Only the registry admin can move it to `Verified`.

### Runbook: verify an institution

1. Confirm the request comes from the institution's registered account and
   that the payout address belongs to the school.
2. Read the record and check the name, country, and payout address:

   ```bash
   stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
     --source-account <read-only-key> --network testnet \
     -- get_institution --institution GINSTITUTION...
   ```

3. Confirm you are using the registry admin key:

   ```bash
   stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
     --source-account <registry-admin-key> --network testnet -- admin
   ```

4. Submit verification:

   ```bash
   stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
     --source-account <registry-admin-key> --network testnet \
     -- verify --institution GINSTITUTION...
   ```

5. Confirm with `is_verified` returning `true`, or on `/institutions` showing
   status `verified`.

**Security implications**

- Verification makes the institution eligible to receive tuition from any
  sponsor. A mistaken verification can route real funds to the wrong payout
  address.
- The transaction is public and permanent. A verified record cannot be
  deleted; it can only be suspended.
- `verify` works on both `Pending` and `Suspended` records, so the same call
  is used to reinstate a suspended institution. Re-check the reason for the
  suspension before reinstating.

### Runbook: suspend an institution

Use suspension when an institution is compromised, fraudulent, or no longer
authorised to receive tuition.

1. Read the record and confirm the current status is `verified` (`suspend`
   rejects any other status):

   ```bash
   stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
     --source-account <read-only-key> --network testnet \
     -- get_institution --institution GINSTITUTION...
   ```

2. Suspend with the registry admin key:

   ```bash
   stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
     --source-account <registry-admin-key> --network testnet \
     -- suspend --institution GINSTITUTION...
   ```

3. Confirm the status is `suspended`. The activity feed shows
   `Institution suspended`.

**Security implications**

- Suspension blocks **new grants** and makes `payout_of` trap. Existing
  escrowed terms cannot be released while the institution is suspended:
  `release_term` fails and `sweep` skips the grant.
- Suspension does **not** claw back funds already released, and it does not
  automatically refund anyone. For each affected grant with an attested or
  disputed current term, the sponsor must dispute in-window (or the term must
  already be disputed) so the escrow admin can refund it.
- Because suspension freezes payouts, a wrongful suspension can strand funds
  until it is reversed with `verify`. Tell affected sponsors and the escrow
  admin when you suspend.

### Emergency: institution suspected compromised

1. Suspend the institution immediately with the registry admin key.
2. Ask sponsors of its active grants to dispute any attested term inside the
   dispute window.
3. The escrow admin resolves each disputed term as a refund (`release=false`).
4. Investigate, rotate keys if needed, then reinstate with `verify` only
   after the institution establishes a safe payout address via
   `update_payout`.

## 3. Resolving disputes

A sponsor can dispute an attested term before the dispute window closes. The
term becomes `disputed` and its funds are frozen until the escrow admin calls
`resolve_dispute(grant_id, term_index, release)`. Either choice is final:
`release=true` pays the institution's registered payout address;
`release=false` refunds the sponsor. In both cases the grant advances.

### Runbook: resolve a dispute (UI)

1. Open `/admin`.
2. Connect Freighter with the **escrow admin** wallet. If the wallet is not
   the escrow admin, the page names the address the contract expects.
3. Review each disputed term: grant number, term, amount, sponsor,
   institution, and attestation time.
4. Use the grant page, the activity feed, and any off-chain evidence
   (attendance records, sponsor/institution statements) to decide.
5. Choose **Pay the institution** or **Refund the sponsor**.
6. Confirm in the dialog, then sign in Freighter. The dialog warns that the
   choice is final.
7. Wait for the transaction status to change to "Confirmed and indexed". The
   page reloads the dispute list.

### Runbook: resolve a dispute (CLI fallback)

```bash
# Pay the institution
stellar contract invoke --id "$NEXT_PUBLIC_ESCROW_CONTRACT" \
  --source-account <escrow-admin-key> --network testnet \
  -- resolve_dispute --grant_id 42 --term_index 0 --release true

# Refund the sponsor
stellar contract invoke --id "$NEXT_PUBLIC_ESCROW_CONTRACT" \
  --source-account <escrow-admin-key> --network testnet \
  -- resolve_dispute --grant_id 42 --term_index 1 --release false
```

If the institution is suspended, `release=true` fails because `payout_of`
traps. Refund instead, or reinstate the institution first if the suspension
was a mistake.

**Security implications**

- The escrow admin can move escrowed funds. This is the single most powerful
  key in the protocol. Use it only for disputes, never for routine tasks.
- Resolution is irreversible. The contract has no appeal or reversal path.
- The escrow admin is separate from the registry admin by design. Do not use
  the same key for both roles.
- Record the reason for each decision off-chain (issue, ticket, email). The
  chain records only `DisputeResolved { grant_id, term_index, released,
  amount }`.
- The `/admin` page shows only terms in `disputed` status and re-reads the
  admin from the contract. A stale page cannot let a non-admin sign.

## 4. Circuit breaker and emergency procedures

### Current state of the contracts

The deployed **v0.2.0** contracts (`tuitio-contract`) have **no global pause
or circuit-breaker function**, and no admin function to halt the escrow.
This is a factual limitation of the current deployment, not an omitted
runbook.

The usable controls today are:

| Control | Who can use it | Effect |
|---|---|---|
| Suspend an institution | Registry admin | Blocks new grants naming it; blocks payout, so `release_term` fails and `sweep` skips it |
| Dispute an attested term | Sponsor, inside the window | Freezes the term until the escrow admin resolves it |
| Cancel a grant | Sponsor, while the current term is `Pending` | Refunds all unsettled terms |
| Take the frontend offline | Vercel operator | Stops the UI from accepting new signatures; does not change chain state |
| Rotate an admin key | Current admin, two-step handover | Removes access from a compromised key |

### Emergency runbook: suspected protocol incident

1. **Stop new exposure.** Suspend any institution known to be involved
   (section 2).
2. **Protect open terms.** Ask sponsors to dispute attested terms in-window.
   Terms already `disputed` are frozen.
3. **Triage funds.**
   - `Pending` terms: sponsor can `cancel_grant` to refund unsettled terms.
   - `Attested` terms: sponsor disputes, then escrow admin refunds.
   - `Disputed` terms: escrow admin resolves as refund if the claim is not
     valid.
4. **Contain the UI if needed.** Roll back the Vercel deployment to a known
   good version or disable the project. This does not stop direct contract
   calls; the chain remains authoritative.
5. **Rotate compromised keys.** Use the two-step admin handover below. Rotate
   the registry and escrow admin keys separately, and never reuse a key.
6. **Post-incident.** Publish a summary of affected grants, transactions,
   and key changes.

### Admin key handover (both contracts)

Admin handover is two-step so a typo cannot strand the role:

```bash
# 1. Current admin proposes the new address (registry example)
stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
  --source-account <current-admin-key> --network testnet \
  -- propose_admin --new_admin GNEWADMIN...

# 2. New admin accepts, proving control of the address
stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
  --source-account <new-admin-key> --network testnet -- accept_admin

# Cancel an outstanding proposal before it is accepted
stellar contract invoke --id "$NEXT_PUBLIC_REGISTRY_CONTRACT" \
  --source-account <current-admin-key> --network testnet \
  -- cancel_admin_proposal
```

For the escrow contract there is no `propose_admin` in the current deployed
version: `Config.admin` is set at `initialize` and the deployed contract has
no admin-transfer entry point. Treat the escrow admin key as non-rotatable
without a contract redeploy and a new `initialize`; protect it accordingly.
If a newer contract release adds an escrow handover, follow the same
two-step pattern and update this guide.

**Security implications**

- The current admin keeps all powers until `accept_admin` succeeds. A
  mistyped proposal is harmless as long as the current admin cancels or
  overwrites it.
- Proposing again overwrites the pending invitation. Verify the address
  before you propose.
- Handover is public and the event log records both addresses. Announce
  planned handovers so users can spot a malicious `AdminChanged` event.

### Protocol fees

The deployed contracts have **no protocol fee**. `create_grant` transfers the
full commitment into escrow, and each `release_term` / `resolve_dispute`
pays 100% of `term_amount` to the institution's payout address (or back to
the sponsor on refund). There is no fee parameter, fee recipient, or
withdrawal function in `Config` or elsewhere.

Therefore:

- There is no fee-management admin action to run today.
- No frontend environment variable or admin button changes fees.
- If a future contract release adds a fee, document here: the fee parameter,
  its bounds, who can change it, the event emitted, and the migration plan.
  Until then, do not promise fee revenue or ask sponsors for fees.

## 5. Routine admin checklists

### Daily checks

- Read `get_config` on the escrow and confirm the admin address is expected.
- Read `pending_admin` on the registry; investigate any unexpected pending
  handover.
- Open `/admin` and check for disputed terms awaiting resolution.
- Check `/institutions` for unexpected `pending` or `suspended` records.
- Check `GET /api/stats` and the dashboard activity feed for unusual spikes.

### Before verifying an institution

- [ ] Name and country match the real school.
- [ ] Payout address is controlled by the school (not the applicant's
      personal wallet unless that is intended).
- [ ] No duplicate record under another address.
- [ ] Request is documented off-chain.

### Before suspending an institution

- [ ] Evidence reviewed and decision recorded.
- [ ] Sponsors of active grants notified.
- [ ] Escrow admin aware (for pending refunds).
- [ ] Reinstatement conditions written down.

### Before resolving a dispute

- [ ] Connected wallet is the escrow admin, not the registry admin.
- [ ] Evidence from both sponsor and institution reviewed.
- [ ] Institution status checked; do not attempt `release=true` while
      suspended.
- [ ] Decision and rationale recorded off-chain.
