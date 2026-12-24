/**
 * Lines of an imagined court, as a quiet background that fades out where the text is. Put it in a
 * `relative` box.
 */
export function CourtLines({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMaxYMid slice"
      className={`court pointer-events-none absolute inset-0 h-full w-full max-sm:opacity-50 [&_*]:[vector-effect:non-scaling-stroke] [mask-image:linear-gradient(to_right,transparent_25%,black_70%)] ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M0 40H1200M0 560H1200M600 40V560" />
      <circle cx="600" cy="300" r="90" />
      <circle cx="600" cy="300" r="5" fill="currentColor" />
      <path d="M1200 110H1010V490H1200M1200 210H1110V390H1200" />
      <path d="M1010 236a76 76 0 0 0 0 128" />
      <path d="M1200 60C960 60 860 180 860 300s100 240 340 240" strokeDasharray="10 12" />
      <path d="M0 110H190V490H0M0 210H90V390H0M190 236a76 76 0 0 1 0 128" />
    </svg>
  );
}
