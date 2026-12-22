"use client";

import { CompactLogo } from "@/components/logo";
import { Button } from "@/components/ui/button";

/** Shown when a page cannot load, for example while the database is unreachable. */
export default function ErrorPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:py-32">
      <CompactLogo className="mx-auto mb-6 size-24 animate-pop" />
      <h1 className="text-4xl font-extrabold">This page could not load</h1>
      <p className="mt-3 text-soft">
        The problem is on our side and results already saved are not affected. Please try again in a
        moment.
      </p>
      <Button variant="gold" size="lg" className="mt-8" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </div>
  );
}
