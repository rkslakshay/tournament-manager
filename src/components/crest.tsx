import type { CSSProperties } from "react";
import { crestOf } from "@/lib/team-crest";

/** A team's pennant, sized by the text around it. Decoration: the name always stands next to it. */
export function Crest({ name, className = "" }: { name: string; className?: string }) {
  const { letters, colour } = crestOf(name);
  return (
    <span
      aria-hidden
      data-letters={letters}
      className={`crest ${className}`}
      style={{ "--crest": colour } as CSSProperties}
    />
  );
}
