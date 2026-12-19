"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { managedSlugs } from "@/components/admin/use-admin-token";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api-client";
import type { PublicView } from "@/lib/public-view";

/** Tournaments this device holds an admin link for, newest first. Renders nothing if none. */
export function MyTournaments() {
  const [mine, setMine] = useState<PublicView["tournament"][]>([]);

  useEffect(() => {
    let current = true;
    void Promise.allSettled(
      managedSlugs().map((slug) => apiFetch<PublicView>(`/api/t/${slug}`)),
    ).then((results) => {
      if (!current) return;
      setMine(
        results
          .flatMap((r) => (r.status === "fulfilled" ? [r.value.tournament] : []))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    });
    return () => {
      current = false;
    };
  }, []);

  if (mine.length === 0) return null;
  return (
    <section aria-labelledby="mine">
      <h2 id="mine" className="font-display text-2xl font-bold tracking-tight">
        Your tournaments
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Remembered on this device only. Keep your admin links safe as well.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {mine.map((t) => (
          <li key={t.slug}>
            <Link
              href={`/t/${t.slug}/admin`}
              className="flex h-full items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 hover:border-accent-500 dark:border-slate-800"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{t.name}</span>
                <span className="block text-sm text-slate-500 dark:text-slate-400">{t.sport}</span>
              </span>
              <StatusBadge status={t.status} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
