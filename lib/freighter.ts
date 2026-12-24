// The one place Freighter is loaded. A dynamic import keeps the wallet code out
// of the initial bundle.

let loading: Promise<typeof import("@stellar/freighter-api")> | null = null;

/** Every caller shares one import. A failed load is forgotten, so it retries. */
export function loadFreighter() {
  loading ??= import("@stellar/freighter-api").catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
