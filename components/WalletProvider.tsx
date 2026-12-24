"use client";

// React context holding the connected Freighter address. All contract writes
// flow through here.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { loadFreighter } from "@/lib/freighter";
import { classifyWalletError, walletErrorMessage } from "@/lib/walletErrors";

interface WalletState {
  address: string | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  /// Forgets the address in this app. Freighter has no revoke call, so an
  /// authorized wallet is restored again on the next full page load.
  disconnect: () => void;
  /// Network passphrase Freighter reports, or null when disconnected or
  /// Freighter has not answered.
  network: string | null;
  /// Whether Freighter is on a network other than the one this app expects,
  /// or null when disconnected or Freighter has not answered.
  wrongNetwork: boolean | null;
  /// Whether the Freighter extension is detected in this browser.
  isFreighterInstalled: boolean;
}

const WalletContext = createContext<WalletState>({
  address: null,
  connecting: false,
  error: null,
  connect: async () => {},
  disconnect: () => {},
  network: null,
  wrongNetwork: null,
  isFreighterInstalled: false,
});

/**
 * React context that holds the connected Freighter address.
 *
 * @param props.children - App subtree that can call {@link useWallet}.
 * @remarks Restores an already-authorised address on mount; nothing is stored in localStorage.
 */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [wrongNetwork, setWrongNetwork] = useState<boolean | null>(null);
  const [isFreighterInstalled, setIsFreighterInstalled] = useState(false);

  // Read the network passphrase Freighter reports and derive both the raw
  // passphrase and whether it differs from the one this app expects.
  const refreshNetwork = useCallback(async () => {
    try {
      const freighterApi = await loadFreighter();
      const details = await freighterApi.getNetworkDetails();
      // Failures arrive in an `error` field as often as they are thrown.
      const passphrase = details.error ? null : details.networkPassphrase || null;
      setNetwork(passphrase);
      if (!passphrase) {
        setWrongNetwork(null);
        return;
      }
      const expectedPassphrase =
        process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE?.trim() ||
        "Test SDF Network ; September 2015";
      setWrongNetwork(passphrase !== expectedPassphrase);
    } catch {
      setNetwork(null);
      setWrongNetwork(null);
    }
  }, []);

  // Restore an already-authorized wallet on mount.
  useEffect(() => {
    (async () => {
      try {
        const freighterApi = await loadFreighter();
        const connected = await freighterApi.isConnected();
        // The call resolving at all means the extension is present.
        setIsFreighterInstalled(true);
        if (connected.isConnected) {
          const { address } = await freighterApi.getAddress();
          if (address) {
            setAddress(address);
            await refreshNetwork();
          }
        }
      } catch {
        // Freighter not installed; the connect button surfaces it.
        setIsFreighterInstalled(false);
      }
    })();
  }, [refreshNetwork]);

  // Re-read the network when the tab comes back: the user switches it in the
  // extension, which leaves this tab in the background.
  useEffect(() => {
    if (!address) return;
    const recheck = () => {
      if (document.visibilityState === "visible") void refreshNetwork();
    };
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [address, refreshNetwork]);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const freighterApi = await loadFreighter();
      setIsFreighterInstalled(true);
      const { address } = await freighterApi.requestAccess();
      if (!address) throw new Error("no address returned");
      setAddress(address);
      await refreshNetwork();
    } catch (e) {
      setError(walletErrorMessage(e, "Could not connect. Is Freighter installed?"));
    } finally {
      setConnecting(false);
    }
  }, [refreshNetwork]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setNetwork(null);
    setWrongNetwork(null);
    setError(null);
  }, []);

  return (
    <WalletContext.Provider
      value={{
        address,
        connecting,
        error,
        connect,
        disconnect,
        network: address ? network : null,
        wrongNetwork: address ? wrongNetwork : null,
        isFreighterInstalled,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

/**
 * Reads the wallet context.
 *
 * @returns `{ address, connecting, error, connect }`.
 */
export function useWallet() {
  return useContext(WalletContext);
}

// The raw Freighter signer, shaped for the stellar-sdk contract Client.
/**
 * Builds a Freighter signer for the stellar-sdk contract client.
 *
 * @param networkPassphrase - Network passphrase to sign for.
 * @param address - Connected wallet address, if known.
 * @returns An async signer that throws when Freighter declines or returns no XDR.
 */
export function freighterSigner(networkPassphrase: string, address: string | null) {
  return async (xdr: string) => {
    const freighterApi = await loadFreighter();
    let result;
    try {
      result = await freighterApi.signTransaction(xdr, {
        networkPassphrase,
        address: address ?? undefined,
      });
    } catch (e) {
      // A thrown failure (locked, rejected, …) gets an actionable message.
      const info = classifyWalletError(e);
      if (info.kind !== "unknown") throw new Error(info.message);
      throw e instanceof Error ? e : new Error(info.message);
    }
    // A returned error field is classified too; an empty signature with no
    // error is a malformed response, not a rejection.
    if (result.error) {
      throw new Error(
        walletErrorMessage(result.error, "Freighter declined to sign the transaction"),
      );
    }
    if (!result.signedTxXdr) {
      throw new Error("Freighter declined to sign the transaction");
    }
    return result;
  };
}
