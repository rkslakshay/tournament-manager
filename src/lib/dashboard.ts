import type { PublicMatch, PublicView } from "./public-view";
import { MIN_TEAMS, type TournamentStatus } from "./tournament-config";
import { isAutoDecided } from "./view-model";

/** One tournament as its organizer's dashboard shows it. */
export interface Overview {
  view: PublicView;
  phase: "running" | "upcoming" | "finished";
  /** Matches with a result, and all of them, without byes. */
  done: number;
  total: number;
  live: PublicMatch[];
  /** The next match both teams of are known. */
  next: PublicMatch | null;
  /** The result entered for the latest match in playing order. */
  latest: PublicMatch | null;
  /** What waits for the organizer, or null. */
  task: string | null;
}

const PHASES: Record<TournamentStatus, Overview["phase"]> = {
  DRAFT: "upcoming",
  REGISTRATION: "upcoming",
  IN_PROGRESS: "running",
  COMPLETED: "finished",
  ARCHIVED: "finished",
};

/** Matches that have been played and that there are, leaving out byes. */
export function progressOf(view: PublicView): { done: number; total: number } {
  const matches = view.stages.flatMap((s) => s.matches).filter((m) => !isAutoDecided(m));
  return { done: matches.filter((m) => m.status === "FINISHED").length, total: matches.length };
}

/**
 * What an organizer wants to know about a tournament at a glance. `now` is an ISO time.
 *
 * @example
 * overviewOf(view, new Date().toISOString()).task; // "Ready to start with 8 teams"
 */
export function overviewOf(view: PublicView, now: string): Overview {
  const phase = PHASES[view.tournament.status];
  const matches = view.stages.flatMap((s) => s.matches);
  const live = matches.filter((m) => m.status === "LIVE");
  // Matches without a time come after those with one.
  const time = (m: PublicMatch) => m.scheduledAt ?? "9999";
  const open = matches
    .filter((m) => m.status === "SCHEDULED" && m.homeTeamId && m.awayTeamId)
    .sort((a, b) => time(a).localeCompare(time(b)));
  const played = matches.filter((m) => m.status === "FINISHED" && !isAutoDecided(m));
  const latest = played.reduce<PublicMatch | null>(
    (best, m) =>
      best === null || (m.scheduledAt ?? "").localeCompare(best.scheduledAt ?? "") >= 0 ? m : best,
    null,
  );
  const late = open.filter((m) => m.scheduledAt !== null && m.scheduledAt < now).length;
  const teams = view.teams.length;
  const task =
    phase === "upcoming"
      ? teams < MIN_TEAMS
        ? "Add the teams"
        : `Ready to start with ${teams} teams`
      : phase === "running" && late > 0
        ? `${late} ${late === 1 ? "match has" : "matches have"} passed the start time without a result`
        : null;
  return { view, phase, ...progressOf(view), live, next: open[0] ?? null, latest, task };
}
