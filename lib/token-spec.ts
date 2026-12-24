// The SAC interface spec, apart from token.ts because building it needs
// stellar-sdk at module load. token.ts imports this file on demand, so pages
// that only format amounts do not pull the SDK into their initial bundle.

import { contract, xdr } from "@stellar/stellar-sdk";

/// Minimal SEP-41 / SAC interface spec (`name`, `symbol`, `decimals`). Building
/// the client directly from this spec works for both built-in Stellar Asset
/// Contracts (which have no Wasm bytecode on-chain) and custom SEP-41 tokens.
export const SAC_METADATA_SPEC = new contract.Spec([
  xdr.ScSpecEntry.scSpecEntryFunctionV0(
    new xdr.ScSpecFunctionV0({
      doc: "",
      name: "name",
      inputs: [],
      outputs: [xdr.ScSpecTypeDef.scSpecTypeString()],
    }),
  ),
  xdr.ScSpecEntry.scSpecEntryFunctionV0(
    new xdr.ScSpecFunctionV0({
      doc: "",
      name: "symbol",
      inputs: [],
      outputs: [xdr.ScSpecTypeDef.scSpecTypeString()],
    }),
  ),
  xdr.ScSpecEntry.scSpecEntryFunctionV0(
    new xdr.ScSpecFunctionV0({
      doc: "",
      name: "decimals",
      inputs: [],
      outputs: [xdr.ScSpecTypeDef.scSpecTypeU32()],
    }),
  ),
]);
