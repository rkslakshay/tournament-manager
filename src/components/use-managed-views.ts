import { useEffect, useState } from "react";
import { managedSlugs } from "@/components/admin/use-admin-token";
import { apiFetch, ApiError } from "@/lib/api-client";
import type { PublicView } from "@/lib/public-view";

/**
 * The tournaments this device holds an admin link for, newest first, and how many of them could
 * not be loaded. One that was removed is neither; its code stays on the device, in case it is
 * restored from a backup. Null while they are on their way.
 */
export function useManagedViews(): { views: PublicView[]; failed: number } | null {
  const [state, setState] = useState<{ views: PublicView[]; failed: number } | null>(null);
  useEffect(() => {
    let current = true;
    void Promise.allSettled(
      managedSlugs().map((slug) => apiFetch<PublicView>(`/api/t/${slug}`)),
    ).then((results) => {
      if (!current) return;
      const views = results
        .flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
        .sort((a, b) => b.tournament.createdAt.localeCompare(a.tournament.createdAt));
      const failed = results.filter(
        (r) =>
          r.status === "rejected" &&
          !(r.reason instanceof ApiError && r.reason.code === "NOT_FOUND"),
      ).length;
      setState({ views, failed });
    });
    return () => {
      current = false;
    };
  }, []);
  return state;
}
