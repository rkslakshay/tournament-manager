/** The Podium mark: a track lane bending into a P, standing on a gold top step. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="3 3 33 35" aria-hidden className={className} fill="none" strokeWidth="5.5">
      <path stroke="currentColor" d="M6.75 37V6.75H24A8 8 0 0 1 24 22.75H14" />
      <path stroke="var(--color-gold-500)" d="M14 34.25H33" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="h-7 w-auto" />
      <span className="font-display text-xl font-extrabold tracking-tight">Podium</span>
    </span>
  );
}
