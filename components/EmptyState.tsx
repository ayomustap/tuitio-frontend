import Link from "next/link";
import type { ReactNode } from "react";

export interface EmptyStateAction {
  href: string;
  label: string;
  /// A primary action is emphasised; a secondary one is quieter. Defaults to
  /// primary when a single action is given.
  variant?: "primary" | "secondary";
}

/**
 * A consistent "nothing here yet" panel. Every page that can legitimately hold
 * no data renders one of these rather than a bare sentence, so an empty screen
 * always names what is missing and points at the next useful action instead of
 * looking broken.
 *
 * Presentational only — callers decide *when* a state is empty and pass the
 * copy and call to action that fit the page.
 */
export function EmptyState({
  title,
  description,
  actions,
  icon,
}: {
  title: string;
  description: string;
  /// Zero or more calls to action. The first defaults to the primary style.
  actions?: EmptyStateAction[];
  /// Optional decorative glyph (e.g. an emoji) that distinguishes one empty
  /// state from another at a glance.
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-neutral-800 bg-neutral-900/30 px-6 py-10 text-center">
      {icon && (
        <div aria-hidden className="mb-3 text-2xl opacity-80">
          {icon}
        </div>
      )}
      <p className="text-sm font-medium text-neutral-200">{title}</p>
      <p className="mt-1 max-w-md text-sm text-neutral-400">{description}</p>
      {actions && actions.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {actions.map((action, i) => {
            const variant = action.variant ?? (i === 0 ? "primary" : "secondary");
            const className =
              variant === "primary"
                ? "rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800"
                : "rounded-md border border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-neutral-500";
            return (
              <Link key={action.href} href={action.href} className={className}>
                {action.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
