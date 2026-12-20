"use client";

import { useEffect, useState } from "react";

type Competitions = typeof import("@/lib/competitions");

/** The catalogue of real competitions, loaded only where a format came from one. */
export function useCompetitions(needed: boolean): Competitions | null {
  const [library, setLibrary] = useState<Competitions | null>(null);
  useEffect(() => {
    if (needed) void import("@/lib/competitions").then(setLibrary);
  }, [needed]);
  return library;
}
