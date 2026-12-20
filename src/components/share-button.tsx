"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "./copy-button";

/** Copies the public link of a tournament, or of one team in it (never the admin link). */
export function ShareButton({
  slug,
  team,
  label = "Share",
}: {
  slug: string;
  team?: string;
  label?: string;
}) {
  const [origin, setOrigin] = useState("");
  // Read after hydration so server and first client render match.
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/t/${slug}${team ? `?team=${encodeURIComponent(team)}` : ""}`;
  return origin ? <CopyButton text={url} label={label} /> : null;
}
