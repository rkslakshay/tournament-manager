import { stageTable } from "@/engine/design-play";
import { computeStandings } from "@/engine/standings";
import { swissStandings } from "@/engine/swiss";
import { championOf, type PublicMatch, type PublicStage, type PublicView } from "@/lib/public-view";
import { isLeagueStageType, standingsConfigOf } from "@/lib/tournament-config";
import type { Tx } from "../db";
import { tieRuleOf } from "./results";
import { ServiceError } from "../errors";
import {
  loadAggregate,
  type StoredMatch,
  type StoredStage,
  type TournamentAggregate,
} from "../repositories/tournament-repository";

/**
 * Read-only view of a tournament for the public page: matches plus standings derived from the
 * results. Contains no admin token hash and no internal tournament id.
 */
export async function getPublicView(db: Tx, slug: string): Promise<PublicView> {
  const row = await db.tournament.findUnique({ where: { slug }, select: { id: true } });
  if (!row) throw new ServiceError("NOT_FOUND", "Tournament not found");
  const aggregate = await loadAggregate(db, row.id);
  const venues = await db.venue.findMany({
    where: { tournamentId: row.id },
    orderBy: { name: "asc" },
  });
  return toPublicView(aggregate, venues);
}

export function toPublicView(
  aggregate: TournamentAggregate,
  venues: Array<{ id: string; name: string }>,
): PublicView {
  const { tournament, teams } = aggregate;
  const { config } = tournament;
  const stages = aggregate.stages.map((stage) => toPublicStage(stage, aggregate));
  return {
    tournament: {
      slug: tournament.slug,
      name: tournament.name,
      sport: tournament.sport,
      status: tournament.status,
      format: config.format,
      rules: {
        legs: config.legs,
        pointsForWin: config.pointsForWin,
        pointsForDraw: config.pointsForDraw,
        pointsForLoss: config.pointsForLoss,
        pointsForNarrowWin: config.pointsForNarrowWin ?? null,
        pointsForNarrowLoss: config.pointsForNarrowLoss ?? null,
        allowDraws: config.allowDraws ?? true,
        matchRule: config.matchRule ?? null,
        swissRounds: config.swissRounds ?? null,
        walkoverScore: config.walkoverScore,
        tiebreakers: [...config.tiebreakers],
        thirdPlaceMatch: config.thirdPlaceMatch,
        grandFinalReset: config.grandFinalReset,
        groups: config.groups ?? null,
        advancePerGroup: config.advancePerGroup ?? null,
        custom: config.custom ?? null,
      },
      createdAt: tournament.createdAt.toISOString(),
    },
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      seed: t.seed,
      groupLabel: t.groupLabel ?? null,
      region: t.region,
      rating: t.rating,
      withdrawn: t.withdrawn,
    })),
    venues: venues.map((v) => ({ id: v.id, name: v.name })),
    stages,
    championTeamId: championOf(stages, tournament.status),
  };
}

function toPublicStage(stage: StoredStage, aggregate: TournamentAggregate): PublicStage {
  return {
    id: stage.id,
    order: stage.order,
    type: stage.type,
    groupLabel: stage.groupLabel,
    specId: stage.specId,
    standings: standingsOf(stage, aggregate),
    matches: stage.matches.map((m) =>
      toPublicMatch(m, tieRuleOf(m, stage, aggregate.tournament.config)),
    ),
  };
}

function standingsOf(
  stage: StoredStage,
  { tournament, teams, stages }: TournamentAggregate,
): PublicStage["standings"] {
  if (!isLeagueStageType(stage.type)) return null;
  const standings = standingsConfigOf(tournament.config);
  const { custom } = tournament.config;
  const spec = custom?.stages.find((s) => s.id === stage.specId);
  if (custom && spec) {
    const played = (s: StoredStage) => ({ ...s, specId: s.specId ?? "" });
    const context = { design: custom, teams, standings };
    return stageTable(spec, played(stage), context, stages.map(played));
  }
  if (stage.type === "SWISS") return swissStandings(teams, stage.matches, standings);
  const members =
    stage.type === "GROUP" ? teams.filter((t) => t.groupLabel === stage.groupLabel) : teams;
  return computeStandings(members, stage.matches, standings);
}

function toPublicMatch(m: StoredMatch, rule: PublicMatch["rule"]): PublicMatch {
  return {
    id: m.id,
    round: m.round,
    position: m.position,
    bracket: m.bracket,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    homeSource: m.homeSource,
    awaySource: m.awaySource,
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    winnerTeamId: m.winnerTeamId,
    decidedBy: m.decidedBy,
    rule,
    games: m.games,
    scheduledAt: m.scheduledAt?.toISOString() ?? null,
    venueId: m.venueId,
    version: m.version,
  };
}
