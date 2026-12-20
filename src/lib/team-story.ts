import type { PublicMatch, PublicStage, PublicView } from "./public-view";
import { isAutoDecided } from "./view-model";

export interface TeamStory {
  /** The match being played, or the next one. */
  next: PublicMatch | null;
  /** Other matches still to come, soonest first. */
  later: PublicMatch[];
  /** Newest first. Byes are left out. */
  played: PublicMatch[];
  /** Where the team stands in each table, latest stage first. */
  places: Array<{ stage: PublicStage; rank: number; of: number; points: number }>;
  /** Up to five latest results, newest last. Matches without a result are left out. */
  form: Array<"W" | "D" | "L">;
  /** For example "4 won, 1 drawn, 2 lost". */
  record: string;
}

/**
 * One team's way through a tournament.
 *
 * @example
 * teamStory(view, "lions").next?.scheduledAt; // when they play next
 */
export function teamStory(view: PublicView, teamId: string): TeamStory {
  // Stages come in playing order, and sorting keeps it where nothing else decides.
  const mine = [...view.stages]
    .sort((a, b) => a.order - b.order)
    .flatMap((s) => [...s.matches].sort((a, b) => a.round - b.round || a.position - b.position))
    .filter((m) => (m.homeTeamId === teamId || m.awayTeamId === teamId) && !isAutoDecided(m))
    // Matches without a time come after those that have one.
    .sort((a, b) => (a.scheduledAt ?? "9").localeCompare(b.scheduledAt ?? "9"));
  const open = mine.filter((m) => m.status !== "FINISHED");
  const next = open.find((m) => m.status === "LIVE") ?? open[0] ?? null;
  const results = mine
    .filter((m) => m.status === "FINISHED")
    .map((match) => ({
      match,
      letter:
        match.decidedBy === "NO_RESULT"
          ? null
          : match.winnerTeamId === null
            ? ("D" as const)
            : match.winnerTeamId === teamId
              ? ("W" as const)
              : ("L" as const),
    }));
  const letters = results.flatMap(({ letter }) => letter ?? []);
  const count = (letter: string) => letters.filter((l) => l === letter).length;
  return {
    next,
    later: open.filter((m) => m !== next),
    played: results.map((r) => r.match).reverse(),
    places: view.stages
      .flatMap((stage) => {
        const row = stage.standings?.find((r) => r.teamId === teamId);
        return row
          ? [{ stage, rank: row.rank, of: stage.standings?.length ?? 0, points: row.points }]
          : [];
      })
      .reverse(),
    form: letters.slice(-5),
    record: [
      `${count("W")} won`,
      ...(count("D") > 0 ? [`${count("D")} drawn`] : []),
      `${count("L")} lost`,
    ].join(", "),
  };
}
