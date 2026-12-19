import type { Format } from "@/lib/tournament-config";

/** A small drawing of each format's shape. */
const PATHS: Record<Format, string> = {
  // Everyone against everyone: six points, all joined.
  ROUND_ROBIN:
    "M14 6H34M14 6L6 20M14 6L42 20M14 6L34 34M14 6V34M34 6L42 20M34 6L6 20M34 6L14 34M34 6V34M42 20L34 34M42 20H6M42 20L14 34M34 34H14M34 34L6 20M14 34L6 20",
  SINGLE_ELIM: "M4 6H18V14H4M4 26H18V34H4M18 10H32V30H18M32 20H44",
  DOUBLE_ELIM: "M4 4H16V12H4M16 8H30M4 18H16V26H4M16 22H24V34H4M24 28H30M30 8V28M30 18H44",
  GROUP_KNOCKOUT:
    "M4 4H18V16H4ZM4 24H18V36H4ZM4 8H18M4 12H18M4 28H18M4 32H18M18 10H30V30H18M30 20H44",
  SWISS: "M6 6H16M6 14H16M6 26H16M6 34H16M20 10H30M20 20H30M20 30H30M34 14H44M34 26H44",
  CUSTOM:
    "M4 12H14V28H4ZM20 4H30V16H20ZM20 24H30V36H20ZM36 12H46V28H36ZM14 16L20 10M14 24L20 30M30 10L36 16M30 30L36 24",
};

export function FormatMark({ format, className = "" }: { format: Format; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 50 40"
      className={`h-10 w-[50px] ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <path d={PATHS[format]} />
    </svg>
  );
}
