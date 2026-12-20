import Image from "next/image";
import { cn } from "@/lib/cn";

// Cut from the official artwork by scripts/brand-assets.mjs. `unoptimized`: the files already
// have the right size, and the width and height keep their place while they load.

/** The complete official logo. For places with room for it. */
export function PrimaryLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/podium-logo.webp"
      alt="Podium"
      width={804}
      height={778}
      unoptimized
      priority
      className={className}
    />
  );
}

/** Emblem and name side by side, for the top of every page. */
export function HorizontalLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/podium-horizontal.webp"
      alt="Podium"
      width={632}
      height={160}
      unoptimized
      priority
      className={className}
    />
  );
}

/** The emblem on its navy tile, where the name would be too small to read. */
export function CompactLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/icon-128.png"
      alt=""
      width={128}
      height={128}
      unoptimized
      className={className}
    />
  );
}

/** A panel or page is on its way. */
export function Loading({ text = "Loading…", className }: { text?: string; className?: string }) {
  return (
    <p
      role="status"
      className={cn(
        "flex items-center gap-3 text-sm text-slate-600 motion-safe:animate-pulse dark:text-slate-300",
        className,
      )}
    >
      <CompactLogo className="size-8" />
      {text}
    </p>
  );
}
