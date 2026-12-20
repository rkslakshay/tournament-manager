import type { Status } from "@/lib/competitions";

const LABELS: Record<Status, string> = {
  REGULATIONS: "Verified official format",
  ORGANIZER: "Verified organizer-published format",
  PARTIAL: "Partially verified format",
};

/** How well the rules of a competition are confirmed, in words and with a sign. */
export function Verification({ status }: { status: Status }) {
  const partial = status === "PARTIAL";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm font-semibold ${partial ? "text-slate-600 dark:text-slate-300" : "text-accent-700 dark:text-accent-500"}`}
    >
      <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0">
        <circle
          cx="8"
          cy="8"
          r="7"
          fill={partial ? "none" : "currentColor"}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray={partial ? "3 2" : undefined}
        />
        <path
          d={partial ? "M8 4.5V9M8 11.2v.3" : "M5 8.5 7.2 11 11.5 5.5"}
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={partial ? "stroke-current" : "stroke-white dark:stroke-slate-950"}
        />
      </svg>
      {LABELS[status]}
    </span>
  );
}
