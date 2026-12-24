// Small synchronous in-flight gate for sign-and-send actions. React state
// updates are asynchronous, so two clicks can arrive before a disabled button
// re-renders; this gate blocks the second call in the same tick.

export interface TxGate {
  /// Returns true and marks the gate busy, or false when a transaction is
  /// already in flight.
  tryAcquire(): boolean;
  /// Clears the busy flag after a transaction settles or fails.
  release(): void;
  /// True while a transaction is in flight.
  readonly busy: boolean;
}

export function createTxGate(): TxGate {
  let busy = false;

  return {
    tryAcquire() {
      if (busy) return false;
      busy = true;
      return true;
    },
    release() {
      busy = false;
    },
    get busy() {
      return busy;
    },
  };
}
