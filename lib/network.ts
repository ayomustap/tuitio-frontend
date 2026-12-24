// Small helpers for the testnet banner (#84). A network is treated as testnet
// unless its passphrase names the public Stellar network, so the warning
// fails safe for any non-mainnet network.

export const TESTNET_BANNER_DISMISSED_KEY = "tuitio:testnet-banner-dismissed";

export function isTestnet(passphrase: string): boolean {
  return !/public global stellar network/i.test(passphrase);
}

export function isBannerDismissed(storage: Pick<Storage, "getItem"> | null): boolean {
  try {
    return storage?.getItem(TESTNET_BANNER_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissBanner(storage: Pick<Storage, "setItem"> | null): void {
  try {
    storage?.setItem(TESTNET_BANNER_DISMISSED_KEY, "1");
  } catch {
    // Storage can be unavailable (private mode); dismissal then lasts for
    // this page view only.
  }
}
