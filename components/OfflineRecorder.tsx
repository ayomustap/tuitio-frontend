"use client";

// Invisible client helper that records a viewed grant detail so it can be
// displayed read-only from the offline page later.

import { useEffect } from "react";
import type { Grant, Institution, Term } from "@/lib/api";
import { cacheGrantDetail } from "@/lib/offlineCache";

export function OfflineRecorder({
  grant,
  terms,
  institution,
}: {
  grant: Grant;
  terms: Term[];
  institution: Institution | null;
}) {
  useEffect(() => {
    cacheGrantDetail({ grant, terms, institution });
  }, [grant, terms, institution]);

  return null;
}
