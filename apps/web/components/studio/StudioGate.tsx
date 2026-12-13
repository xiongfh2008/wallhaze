"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  creditsAdapter,
  resolveCommercialGates,
} from "@/lib/api/credits";

/**
 * Commercial gate for the /studio workspace (status-driven Coming Soon).
 *
 * On mount it probes the backend pricing endpoint once; the generation
 * experience renders only when the backend proves `studioPublic: true`.
 * Show a neutral status while loading and fail closed if the probe fails.
 */
export default function StudioGate({
  children,
  fallback,
  loading,
}: {
  children: ReactNode;
  fallback: ReactNode;
  loading: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [probed, setProbed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const pricing = await creditsAdapter.getPricing();
        if (!cancelled) setOpen(resolveCommercialGates(pricing).studioOpen);
      } catch {
        if (!cancelled) setOpen(false);
      } finally {
        if (!cancelled) setProbed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!probed) return <>{loading}</>;
  if (!open) return <>{fallback}</>;
  return <>{children}</>;
}
