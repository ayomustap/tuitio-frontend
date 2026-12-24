"use client";

import { createRoot } from "react-dom/client";

interface ConfirmModalProps {
  /** Title shown above the confirmation text */
  title: string;
  /** Text describing what action will be taken */
  text: string;
  /** Called when the user confirms; the dialog stays up until it settles */
  onConfirm: () => Promise<void>;
  /** Called when the user cancels */
  onCancel?: () => void;
  /** Disabled while a transaction is already pending */
  disabled?: boolean;
}

/**
 * Imperative confirmation dialog. Call it and await the returned promise:
 *
 *   await ConfirmModal({ title, text, onConfirm: async () => { ...tx... } });
 *
 * It mounts a modal into the document, runs `onConfirm` when the user
 * confirms (keeping the dialog up, with a busy state, until that promise
 * settles) and resolves once the dialog is dismissed. This is a plain
 * function, not a React component, so it never calls hooks in the caller's
 * async submit handler.
 */
export function ConfirmModal({
  title,
  text,
  onConfirm,
  onCancel,
  disabled,
}: ConfirmModalProps): Promise<void> {
  if (typeof document === "undefined") {
    // No DOM (e.g. server render): fall back to running the action directly.
    return onConfirm();
  }

  return new Promise<void>((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let busy = false;

    const cleanup = () => {
      root.unmount();
      host.remove();
    };

    const handleConfirm = async () => {
      if (busy) return;
      busy = true;
      render();
      try {
        await onConfirm();
      } finally {
        cleanup();
        resolve();
      }
    };

    const handleCancel = () => {
      if (busy) return;
      cleanup();
      onCancel?.();
      resolve();
    };

    function render() {
      root.render(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
        >
          <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-lg border border-neutral-800 bg-neutral-900/90 p-8">
            <h3 className="text-lg font-medium">{title}</h3>
            <p className="text-center text-sm text-neutral-300">{text}</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleCancel}
                disabled={disabled || busy}
                className="rounded-md border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-300 transition hover:bg-neutral-800 disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={disabled || busy}
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-40"
              >
                {busy ? "Submitting…" : "Confirm"}
              </button>
            </div>
          </div>
        </div>,
      );
    }

    render();
  });
}
