"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Copies `text` to the clipboard and confirms with a polite live message. */
export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string | (() => string);
  label?: string;
}) {
  const [said, setSaid] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(typeof text === "string" ? text : text());
      setSaid("Copied!");
    } catch {
      setSaid("Could not copy");
    }
    setTimeout(() => setSaid(null), 2000);
  }

  return (
    <Button variant="secondary" onClick={copy} className="shrink-0">
      <span aria-live="polite">{said ?? label}</span>
    </Button>
  );
}
