"use client";

// A grant link that warms both the route (Next.js prefetch + service worker
// route cache) and the grant's data as soon as the user shows intent to visit
// it — on hover, keyboard focus, or touch. This makes grant detail navigation
// feel instant and leaves the grant viewable offline if the network drops.

import Link from "next/link";
import type { ReactNode } from "react";
import { prefetchGrantDetail, prefetchRoute } from "@/lib/prefetch";

export function GrantLink({
  grantId,
  className,
  children,
}: {
  grantId: number;
  className?: string;
  children: ReactNode;
}) {
  function warm() {
    void prefetchGrantDetail(grantId).catch(() => {});
    prefetchRoute(`/grants/${grantId}`);
  }

  return (
    <Link
      href={`/grants/${grantId}`}
      prefetch={true}
      onMouseEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
      className={className}
    >
      {children}
    </Link>
  );
}
