import { basisOf } from "@/lib/competitions";
import { isCleanText } from "@/lib/text";
import { championOf, type PublicMatch, type PublicStage, type PublicView } from "@/lib/public-view";
import type { Tx } from "../db";
import { overallOf, standingsOf, tieRuleOf } from "./tables";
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
  const row = isCleanText(slug)
    ? await db.tournament.findUnique({ where: { slug }, select: { id: true } })
    : null;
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
      // The teams so far, also before the start, so a different number shows as a change.
      basis: basisOf(config, teams.length > 0 ? teams.length : undefined),
      rules: {
        legs: config.legs,
        pointsForWin: config.pointsForWin,
        pointsForDraw: config.pointsForDraw,
        pointsForLoss: config.pointsForLoss,
        pointsForNarrowWin: config.pointsForNarrowWin ?? null,
        pointsForNarrowLoss: config.pointsForNarrowLoss ?? null,
        bonus: config.bonus ?? null,
        overs: config.overs ?? null,
        allowDraws: config.allowDraws ?? true,
        matchRule: config.matchRule ?? null,
        swissRounds: config.swissRounds ?? null,
        swissEnding: config.swissEnding ?? null,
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
      voided: t.voided,
      adjustments: t.adjustments,
    })),
    venues: venues.map((v) => ({ id: v.id, name: v.name })),
    stages,
    championTeamId: championOf(stages, tournament.status),
    groupWinners: groupWinners(aggregate, stages),
  };
}

/** The winner of every table, once the last stage is over and has one for each group. */
function groupWinners(
  { tournament }: TournamentAggregate,
  stages: readonly PublicStage[],
): PublicView["groupWinners"] {
  const last = tournament.config.custom?.stages.at(-1);
  if (tournament.status !== "COMPLETED" || !last?.separateWinners || last.groups < 2) return [];
  return stages
    .filter((s) => s.specId === last.id)
    .flatMap((s) => {
      const winner = s.standings?.[0];
      return winner ? [{ stageId: s.id, teamId: winner.teamId }] : [];
    });
}

function toPublicStage(stage: StoredStage, aggregate: TournamentAggregate): PublicStage {
  return {
    id: stage.id,
    order: stage.order,
    type: stage.type,
    groupLabel: stage.groupLabel,
    specId: stage.specId,
    standings: standingsOf(stage, aggregate),
    overall: overallOf(stage, aggregate),
    matches: stage.matches.map((m) =>
      toPublicMatch(m, tieRuleOf(m, stage, aggregate.tournament.config)),
    ),
  };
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
    details: m.details,
    scheduledAt: m.scheduledAt?.toISOString() ?? null,
    venueId: m.venueId,
    version: m.version,
  };
}
