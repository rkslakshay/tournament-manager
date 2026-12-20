import { advanceSwiss } from "@/engine/swiss";
import type { Match } from "@/engine/types";
import { standingsConfigOf } from "@/lib/tournament-config";
import type { TournamentAggregate } from "../repositories/tournament-repository";

/**
 * What new results mean for the pairings of a Swiss tournament: the next round once the latest one
 * is complete, and rounds to drop after a correction (see `advanceSwiss`). Nothing for others.
 */
export function nextSwissRound(
  { tournament, teams, stages }: TournamentAggregate,
  matches: readonly Match[],
): { added: Match[]; removed: Match[] } {
  const stage = stages.find((s) => s.type === "SWISS");
  const { swissRounds, swissEnding } = tournament.config;
  if (!stage || swissRounds === undefined) return { added: [], removed: [] };
  return advanceSwiss(
    teams,
    matches.filter((m) => m.stageId === stage.id),
    standingsConfigOf(tournament.config),
    {
      rounds: swissRounds,
      ending: swissEnding,
      stageId: stage.id,
      idPrefix: `${tournament.id}-`,
    },
  );
}
