"use client";

import { CompactLogo } from "@/components/logo";
import { Button } from "@/components/ui/button";

/** Shown when a page cannot load, for example while the database is unreachable. */
export default function ErrorPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <CompactLogo className="mx-auto mb-6 size-16" />
      <h1 className="text-3xl font-bold">This page could not load</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-300">
        The problem is on our side and results already saved are not affected. Please try again in a
        moment.
      </p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </div>
  );
}
