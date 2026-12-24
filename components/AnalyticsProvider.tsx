"use client";

// Sends a privacy-friendly page view on every App Router navigation.

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/telemetry";

export function AnalyticsProvider() {
  const pathname = usePathname();
  useEffect(() => {
    void trackPageView(pathname);
  }, [pathname]);
  return null;
}
