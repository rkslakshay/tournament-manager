import { MAX_MATCHES } from "@/engine/design";
import { parseRankingKey } from "@/engine/design-play";
import { scheduleMatches } from "@/engine/scheduler";
import type { MatchId } from "@/engine/types";
import type { ScheduleBody } from "@/lib/api-schemas";
import { changeTournament, type Admin, type Db } from "../db";
import { ServiceError } from "../errors";
import { eventHub } from "../events";
import { assertStatus } from "../lifecycle";
import {
  loadAggregate,
  type StoredStage,
  type TournamentAggregate,
} from "../repositories/tournament-repository";

export interface ScheduleOutcome {
  scheduled: number;
  unscheduled: MatchId[];
}

/**
 * Run the auto-scheduler: replace the tournament's venues, assign every open match a start time
 * (`startTime + slot * slotMinutes`) and a venue, and clear the schedule of matches that do not
 * fit. Finished and live matches keep their schedule. Matches that follow a Swiss stage with
 * rounds still to be paired are left for a later run. Runs in one transaction.
 */
export async function scheduleTournament(
  db: Db,
  admin: string | Admin,
  input: ScheduleBody,
): Promise<ScheduleOutcome> {
  const { slug, outcome } = await changeTournament(db, admin, async (tx, tournamentId) => {
    const aggregate = await loadAggregate(tx, tournamentId);
    assertStatus(
      aggregate.tournament.status,
      ["IN_PROGRESS"],
      "Fixtures must be generated before scheduling",
    );

    const matches = aggregate.stages.flatMap((s) => s.matches);
    const open = matches.filter((m) => m.status !== "FINISHED" && m.status !== "LIVE");
    // Only a tournament started before the limit applied to its format can have this many.
    if (open.length > MAX_MATCHES)
      throw new ServiceError(
        "VALIDATION",
        `${open.length} matches are still to be played. At most ${MAX_MATCHES} can be scheduled at once`,
      );

    await tx.venue.deleteMany({ where: { tournamentId } });
    const venues = [];
    for (const name of input.venues)
      venues.push(await tx.venue.create({ data: { tournamentId, name } }));

    const tooEarly = stagesAfterOpenSwiss(aggregate);
    const ready = matches.filter((m) => !tooEarly.has(m.stageId));
    const { assignments, unscheduled: noRoom } = scheduleMatches(ready, {
      venues: venues.map((v) => v.id),
      slots: open.length * (input.minRestSlots + 1) + 1,
      minRestSlots: input.minRestSlots,
      groupStageIds: rankingStages(aggregate.stages),
    });
    const unscheduled = [
      ...noRoom,
      ...open.filter((m) => tooEarly.has(m.stageId)).map((m) => m.id),
    ];

    const start = new Date(input.startTime).getTime();
    for (const a of assignments) {
      await tx.match.update({
        where: { id: a.matchId },
        data: {
          scheduledAt: new Date(start + a.slot * input.slotMinutes * 60_000),
          venueId: a.venueId,
          version: { increment: 1 },
        },
      });
    }
    await tx.match.updateMany({
      where: { id: { in: unscheduled } },
      data: { scheduledAt: null, venueId: null, version: { increment: 1 } },
    });
    return {
      slug: aggregate.tournament.slug,
      outcome: { scheduled: assignments.length, unscheduled },
    };
  });
  eventHub.publish(slug, { type: "tournament_updated" });
  return outcome;
}

/** The stages behind every `groupRank` source, by its key. */
function rankingStages(stages: readonly StoredStage[]): Record<string, string[]> {
  const keys = stages
    .flatMap((s) => s.matches)
    .flatMap((m) => [m.homeSource, m.awaySource])
    .flatMap((source) => (source?.type === "groupRank" ? [source.group] : []));
  return Object.fromEntries(
    [...new Set(keys)].map((key) => {
      const { stage, group } = parseRankingKey(key);
      const behind = stages.filter((s) =>
        s.specId === null
          ? s.groupLabel === key
          : s.specId === stage && (group === null || s.groupLabel === group),
      );
      return [key, behind.map((s) => s.id)];
    }),
  );
}

/** Stages that cannot be timed yet, because a Swiss stage before them still has rounds to pair. */
function stagesAfterOpenSwiss({ tournament, stages }: TournamentAggregate): Set<string> {
  const waiting = new Set<string>();
  for (const spec of tournament.config.custom?.stages ?? []) {
    const after = spec.entries.some((e) => e.from !== "SEEDS" && waiting.has(e.stage));
    const own = stages.filter((s) => s.specId === spec.id);
    const paired = Math.max(0, ...own.flatMap((s) => s.matches.map((m) => m.round)));
    if (after || (spec.kind === "SWISS" && paired < spec.rounds)) waiting.add(spec.id);
    if (after) own.forEach((s) => waiting.add(s.id));
  }
  return waiting;
}
