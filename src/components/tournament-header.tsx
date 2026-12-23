import type { ReactNode } from "react";
import { CourtLines } from "@/components/court-lines";
import { FormatMark } from "@/components/format/format-mark";
import { StatusBadge } from "@/components/status-badge";
import type { PublicView } from "@/lib/public-view";
import { FORMAT_LABELS } from "@/lib/tournament-config";

interface Props {
  view: PublicView;
  /** Small text after the status. */
  note?: ReactNode;
  actions: ReactNode;
  children?: ReactNode;
}

/** The top of every page about one tournament: its name under the floodlights, in both themes. */
export function TournamentHeader({ view, note, actions, children }: Props) {
  const { name, sport, format, status } = view.tournament;
  return (
    <header className="night floodlit relative overflow-hidden text-fg">
      <CourtLines className="text-line" />
      <div className="relative mx-auto max-w-6xl px-4 py-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="flex min-w-0 items-start gap-5">
            <span className="hidden shrink-0 animate-pop rounded-panel border border-gold/40 bg-surface p-4 text-gold sm:block">
              <FormatMark format={format} className="h-12 w-15" />
            </span>
            <div className="min-w-0">
              <h1 className="animate-rise text-3xl leading-tight font-extrabold break-words sm:text-5xl sm:leading-[1.08]">
                {name}
              </h1>
              <p className="mt-2 text-sm text-soft sm:text-base">
                {sport}, {FORMAT_LABELS[format].toLowerCase()}, {view.teams.length} teams
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-soft">
                <StatusBadge status={status} />
                {note}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">{actions}</div>
        </div>
        {children}
      </div>
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-0.5 origin-left animate-fill bg-gold"
      />
    </header>
  );
}
