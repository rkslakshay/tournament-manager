"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "./copy-button";

/** Copies the public link of a tournament (never the admin link). */
export function ShareButton({ slug, label = "Share" }: { slug: string; label?: string }) {
  const [origin, setOrigin] = useState("");
  // Read after hydration so server and first client render match.
  useEffect(() => setOrigin(window.location.origin), []);
  return origin ? <CopyButton text={`${origin}/t/${slug}`} label={label} /> : null;
}
