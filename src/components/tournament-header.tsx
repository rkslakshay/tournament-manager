import type { ReactNode } from "react";
import { CourtLines } from "@/components/court-lines";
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

/** The top of every page about one tournament: its name on a dark court. */
export function TournamentHeader({ view, note, actions, children }: Props) {
  const { name, sport, format, status } = view.tournament;
  return (
    <header className="relative overflow-hidden bg-slate-950 text-white">
      <CourtLines className="text-slate-800" />
      <div className="relative mx-auto max-w-6xl px-4 py-5 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-bold tracking-tight sm:text-4xl">{name}</h1>
            <p className="mt-1 text-sm text-slate-300 sm:mt-2 sm:text-base">
              {sport}, {FORMAT_LABELS[format].toLowerCase()}, {view.teams.length} teams
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <StatusBadge status={status} />
              {note}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">{actions}</div>
        </div>
        {children}
      </div>
    </header>
  );
}
