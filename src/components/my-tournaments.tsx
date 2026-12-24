"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { useManagedViews } from "@/components/use-managed-views";

const SHOWN = 6;

/** Tournaments this device holds an admin link for, newest first. Renders nothing if none. */
export function MyTournaments() {
  const mine = (useManagedViews()?.views ?? []).map((v) => v.tournament);
  if (mine.length === 0) return null;
  return (
    <section aria-labelledby="mine" className="animate-rise">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="mine" className="font-display text-2xl font-extrabold">
            Your tournaments
          </h2>
          <p className="mt-1 text-sm text-muted">
            Remembered on this device only. Keep your admin links safe as well.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-10 items-center text-sm font-bold text-accent underline-offset-4 hover:underline"
        >
          Open the dashboard
        </Link>
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {mine.slice(0, SHOWN).map((t) => (
          <li key={t.slug}>
            <Link
              href={`/t/${t.slug}/admin`}
              className="lift flex h-full items-center justify-between gap-3 rounded-card p-4"
            >
              <span className="min-w-0">
                <span className="block truncate font-bold">{t.name}</span>
                <span className="block text-sm text-muted">{t.sport}</span>
              </span>
              <StatusBadge status={t.status} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
