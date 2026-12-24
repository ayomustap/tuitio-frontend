"use client";

// Sponsor flow: fund a grant for one term of tuition. The full commitment
// (per-term amount x terms) transfers into escrow on submission.
import { FreighterEmptyState } from "./FreighterEmptyState";
import { ConfirmModal } from "./ConfirmModal";

import { useEffect, useRef, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";
import { useTokenMetadata } from "./useTokenMetadata";
import { escrowClient } from "@/lib/contracts";
import { walletErrorMessage } from "@/lib/walletErrors";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import { createTxGate } from "@/lib/txGuard";
import { formatTokenAmount, tokenInputStep, toSmallestUnit } from "@/lib/token";
import { t, tRich } from "@/lib/i18n";
import { validateGrantForm } from "@/lib/validation";
import { TokenAmount } from "./TokenAmount";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

/**
 * Sponsor form that funds a new grant through the escrow contract.
 *
 * Loads verified institutions, shows the total commitment, and requires a
 * connected Freighter wallet. Defaults: 50 per term, 3 terms.
 *
 * @remarks Inputs have visible labels; submit button announces pending state.
 */
export function CreateGrantForm() {
  const { address, connecting } = useWallet();
  const [institutionError, setInstitutionError] = useState<string | null>(null);
  const [beneficiaryError, setBeneficiaryError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const online = useOnlineStatus();
  const token = useTokenMetadata(env.tokenContract);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institution, setInstitution] = useState("");
  const [beneficiary, setBeneficiary] = useState("");
  const [termAmount, setTermAmount] = useState("50");
  const [termsTotal, setTermsTotal] = useState("3");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const gate = useRef(createTxGate());

  useEffect(() => {
    let cancelled = false;
    api
      .institutions()
      .then((list) => {
        if (cancelled) return;
        const live = list.filter((i) => i.status === "verified");
        setInstitutions(live);
        if (live.length > 0) setInstitution(live[0].address);
      })
      .catch(() => {
        if (!cancelled) setError(t("createGrant.loadFailed"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const perTermSmallest = toSmallestUnit(termAmount || "0", token);
  const totalSmallest =
    Number(perTermSmallest) * Math.max(0, Number(termsTotal) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!address) return;
    const check = validateGrantForm({
      institution,
      beneficiary,
      termAmount,
      termsTotal,
      decimals: token.decimals,
    });
    if (!check.valid) {
      setSuccess(null);
      setError(
        Object.values(check.errors)[0] ?? "Check the form values and try again.",
      );
      return;
    }
    if (!gate.current.tryAcquire()) return;
    setPending(true);
    setError(null);
    setSuccess(null);
    setInstitutionError(null);
    setBeneficiaryError(null);
    setAmountError(null);
    setTermsError(null);
    try {
      await ConfirmModal({
        title: "Fund grant",
        text: `Fund a grant for ${beneficiary} with ${termsTotal} term(s) at ${termAmount} ${token.symbol} per term? Total commitment: ${formatTokenAmount(totalSmallest, token)}. This will transfer the full amount into escrow on submission.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.create_grant({
            sponsor: address,
            beneficiary: beneficiary.trim(),
            institution: institution.trim(),
            token_id: env.tokenContract,
            term_amount: check.termAmountSmallest,
            terms_total: check.termsTotal,
          });
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) {
            setTxHash(hash);
          } else {
            setSuccess("Grant submitted.");
          }
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending || connecting || institutions.length === 0,
      });
      setPending(false);
    } catch (e) {
      setError(
        walletErrorMessage(e, t("createGrant.failed")),
      );
    } finally {
      gate.current.release();
      setPending(false);
    }
  }

  if (!address) {
    return <FreighterEmptyState />;
  }

  const input =
    "w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-500";

  return (
    <form
      onSubmit={submit}
      className="space-y-4"
      aria-error={error || institutionError || beneficiaryError || amountError || termsError ? "form" : undefined}
    >
      <div>
        <label className="mb-1 block text-xs text-neutral-400">{t("createGrant.institution")}</label>
        <select
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          className={input}
          required
          aria-describedby={institutionError ? "institution-error" : undefined}
        >
          {institutions.length === 0 && <option value="">{t("createGrant.noInstitutions")}</option>}
          {institutions.map((i) => (
            <option key={i.address} value={i.address}>
              {i.name} ({i.country})
            </option>
          ))}
        </select>
        {institutionError && (
          <p id="institution-error" className="mt-1 text-[11px] text-red-400">
            {institutionError}
          </p>
        )}
      </div>
      <div>
        <label className="mb-1 block text-xs text-neutral-400">{t("createGrant.beneficiary")}</label>
        <input
          value={beneficiary}
          onChange={(e) => setBeneficiary(e.target.value)}
          placeholder={t("createGrant.addressPlaceholder")}
          className={`${input} font-mono`}
          required
          aria-describedby={beneficiaryError ? "beneficiary-error" : undefined}
        />
        {beneficiaryError && (
          <p id="beneficiary-error" className="mt-1 text-[11px] text-red-400">
            {beneficiaryError}
          </p>
        )}
        <p className="mt-1 text-[11px] text-neutral-500">
          {t("createGrant.beneficiaryHint")}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1 block text-xs text-neutral-400">
            {t("createGrant.amount", { symbol: token.symbol })}
          </label>
          <input
            type="number"
            min="0"
            step={tokenInputStep(token)}
            value={termAmount}
            onChange={(e) => setTermAmount(e.target.value)}
            className={input}
            required
            aria-describedby={amountError ? "amount-error" : undefined}
          />
          {amountError && (
            <p id="amount-error" className="mt-1 text-[11px] text-red-400">
              {amountError}
            </p>
          )}
        </div>
        <div>
          <label className="mb-1 block text-xs text-neutral-400">{t("createGrant.terms")}</label>
          <input
            type="number"
            min="1"
            max="12"
            value={termsTotal}
            onChange={(e) => setTermsTotal(e.target.value)}
            className={input}
            required
            aria-describedby={termsError ? "terms-error" : undefined}
          />
          {termsError && (
            <p id="terms-error" className="mt-1 text-[11px] text-red-400">
              {termsError}
            </p>
          )}
        </div>
      </div>
      <div className="rounded-md bg-neutral-900/70 p-3 text-sm">
        {tRich("createGrant.total", {
          total: (
            <span className="font-mono">
              <TokenAmount amount={totalSmallest} metadata={token} />
            </span>
          ),
        })}
        <div className="text-[11px] text-neutral-500">
          {tRich("createGrant.perTerm", {
            amount: <TokenAmount amount={Number(perTermSmallest)} metadata={token} />,
          })}
        </div>
      </div>
      <button
        type="submit"
        disabled={pending || connecting || institutions.length === 0 || !online}
        aria-busy={pending}
        className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50"
      >
        {pending ? t("wallet.confirm") : t("createGrant.submit")}
      </button>
      {!online && (
        <p className="text-xs text-amber-300">
          You are offline — funding is disabled until connectivity returns.
        </p>
      )}
      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const grants = await api.grants({ sponsor: address ?? undefined });
            return grants.length > 0;
          }}
        />
      )}
      {success && <p role="status" className="text-sm text-emerald-400">{success}</p>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {/* The error <p> above has role="alert", which screen readers announce
          assertively on its own, so the live region only needs to carry the
          in-progress and success transitions — echoing the error here as well
          would double-announce it (and double-render it in the DOM). */}
      <TxStatusLive
        message={
          pending
            ? "Transaction in progress. Confirm in Freighter."
            : success || null
        }
      />
    </form>
  );
}
