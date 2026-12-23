"use client";

// Copy affordance for truncated addresses and transaction hashes (#42). Shows
// a short "Copied" confirmation and falls back to a hidden textarea when the
// async clipboard API is unavailable (e.g. a non-secure context).

import { useEffect, useRef, useState } from "react";

/**
 * Copies a value to the clipboard and shows a short "Copied" confirmation.
 *
 * @param props.value - Text to copy.
 * @param props.label - Accessible name and title before copying. Defaults to "Copy".
 * @param props.className - Optional class override for the button.
 * @remarks `aria-label` and `title` change to "Copied" after a copy.
 */
export function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  /// Accessible name for the button, e.g. "Copy sponsor address".
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } catch {
        // Nothing more we can do; the value is still visible on the page.
      }
      document.body.removeChild(area);
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      className={
        className ??
        "inline-flex items-center rounded border border-neutral-700 px-1.5 py-0.5 text-[10px] text-neutral-400 transition hover:border-neutral-500 hover:text-neutral-200"
      }
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
