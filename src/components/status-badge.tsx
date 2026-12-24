import type { TournamentStatus } from "@/lib/tournament-config";

const LABELS: Record<TournamentStatus, { text: string; className: string }> = {
  DRAFT: { text: "Draft", className: "border border-line-strong text-soft" },
  REGISTRATION: { text: "Upcoming", className: "bg-accent-soft text-accent" },
  IN_PROGRESS: { text: "Live", className: "bg-live-soft text-live" },
  COMPLETED: { text: "Completed", className: "bg-gold-soft text-gold-ink" },
  ARCHIVED: { text: "Archived", className: "bg-sunken text-muted" },
};

/** Tournament status as a labelled pill (text, not colour alone, carries the meaning). */
export function StatusBadge({ status }: { status: TournamentStatus }) {
  const { text, className } = LABELS[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${className}`}
    >
      {status === "IN_PROGRESS" && (
        <span aria-hidden className="size-1.5 animate-live rounded-full bg-live" />
      )}
      {text}
    </span>
  );
}
