"use client";

// Contract bindings for the two deployed Tuitio contracts, using the
// stellar-sdk contract Client with Freighter as the signer.

import type { contract } from "@stellar/stellar-sdk";
import { env } from "./env";

export interface TuitioEscrow {
  create_grant: (args: {
    sponsor: string;
    beneficiary: string;
    institution: string;
    token_id: string;
    term_amount: bigint;
    terms_total: number;
  }) => Promise<contract.AssembledTransaction<number>>;
  attest_term: (args: { grant_id: number; term_index: number }) => Promise<contract.AssembledTransaction<void>>;
  release_term: (args: { grant_id: number; term_index: number }) => Promise<contract.AssembledTransaction<void>>;
  dispute_term: (args: { grant_id: number; term_index: number }) => Promise<contract.AssembledTransaction<void>>;
  resolve_dispute: (args: {
    grant_id: number;
    term_index: number;
    release: boolean;
  }) => Promise<contract.AssembledTransaction<void>>;
  cancel_grant: (args: { grant_id: number }) => Promise<contract.AssembledTransaction<void>>;
  /// Permissionless batch settlement for up to 20 grants whose current term is
  /// attested and past its dispute window. Entries that cannot settle are
  /// skipped on-chain; resolves to the number of terms released.
  sweep: (args: {
    grant_ids: Array<number | bigint>;
  }) => Promise<contract.AssembledTransaction<contract.Result<number> | number>>;
  /// Read-only: the escrow's configuration, including the admin who resolves
  /// disputes. Simulated rather than submitted, so it costs nothing.
  get_config: () => Promise<
    contract.AssembledTransaction<{
      admin: string;
      registry: string;
      dispute_window: bigint;
    }>
  >;
}

export interface TuitioRegistry {
  register: (args: {
    caller: string;
    payout: string;
    name: string;
    country: string;
  }) => Promise<contract.AssembledTransaction<void>>;
  update_payout: (args: {
    institution: string;
    new_payout: string;
  }) => Promise<contract.AssembledTransaction<void>>;
}

type SignFn = (
  xdr: string,
  opts?: { networkPassphrase?: string; address?: string },
) => Promise<{ signedTxXdr: string; signerAddress: string; error?: unknown }>;

// stellar-sdk is by far the heaviest dependency, so it is fetched when the
// first contract client is built, not when a page that might need one loads.
async function loadContractSdk() {
  return (await import("@stellar/stellar-sdk")).contract;
}

export async function escrowClient(publicKey: string, signTransaction: SignFn) {
  const { Client } = await loadContractSdk();
  return Client.from<TuitioEscrow>({
    contractId: env.escrowContract,
    rpcUrl: env.rpcUrl,
    networkPassphrase: env.networkPassphrase,
    publicKey,
    signTransaction: signTransaction as never,
  });
}

export async function registryClient(publicKey: string, signTransaction: SignFn) {
  const { Client } = await loadContractSdk();
  return Client.from<TuitioRegistry>({
    contractId: env.registryContract,
    rpcUrl: env.rpcUrl,
    networkPassphrase: env.networkPassphrase,
    publicKey,
    signTransaction: signTransaction as never,
  });
}
