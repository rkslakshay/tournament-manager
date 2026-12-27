import { randomInt } from "node:crypto";
import { defaultSwissRounds, swissRoundLimit } from "@/engine/swiss";
import { MIN_TEAMS } from "@/lib/tournament-config";
import { planStages, type StagePlan } from "@/lib/plan-stages";
import type { Prisma } from "@prisma/client";
import { changeTournament, type Admin, type Db } from "../db";
import { ServiceError } from "../errors";
import { eventHub } from "../events";
import { assertTransition } from "../lifecycle";
import {
  loadAggregate,
  toMatchCreateData,
  type TournamentAggregate,
} from "../repositories/tournament-repository";

/**
 * Generate fixtures and lock the teams: runs the generator for the configured format,
 * persists stages and matches, stores group labels and moves the tournament to IN_PROGRESS,
 * all in one transaction. Swiss events get round 1 now and their round count fixed; later
 * rounds are paired as results come in (see `recordResult`). A custom format makes its random
 * draws now: their seed is stored, so anyone can reproduce the draw.
 */
export async function startTournament(db: Db, admin: string | Admin): Promise<TournamentAggregate> {
  const started = await changeTournament(db, admin, async (tx, tournamentId) => {
    const { tournament, teams } = await loadAggregate(tx, tournamentId);
    let { config } = tournament;
    assertTransition(tournament.status, "IN_PROGRESS");
    if (teams.length < MIN_TEAMS) {
      throw new ServiceError("VALIDATION", `At least ${MIN_TEAMS} teams are needed to start`);
    }

    const waiting = await tx.signUp.count({ where: { tournamentId } });
    if (waiting > 0) {
      const who = waiting === 1 ? "One team is" : `${waiting} teams are`;
      throw new ServiceError(
        "INVALID_STATE",
        `${who} waiting for an answer. Accept or decline them under Teams first`,
      );
    }

    if (tournament.config.format === "SWISS") {
      const rounds = swissRoundLimit(
        tournament.config.swissRounds ?? defaultSwissRounds(teams.length),
        tournament.config.swissEnding,
      );
      if (rounds > teams.length - 1) {
        throw new ServiceError(
          "VALIDATION",
          `A Swiss event with ${teams.length} teams can have at most ${teams.length - 1} rounds`,
        );
      }
      // Fix the round count now, so later pairing knows when the event ends.
      config = { ...config, swissRounds: rounds };
    }
    if (config.custom) {
      config = { ...config, custom: { ...config.custom, drawSeed: randomInt(2 ** 31) } };
    }

    const plan = generatePlan(() => planStages(config, teams, `${tournament.id}-`));
    for (const stage of plan.stages) {
      await tx.stage.create({
        data: {
          id: stage.id,
          tournamentId,
          order: stage.order,
          type: stage.type,
          config: { groupLabel: stage.groupLabel, specId: stage.specId ?? null },
        },
      });
      await tx.match.createMany({ data: stage.matches.map(toMatchCreateData) });
    }
    for (const [teamId, groupLabel] of Object.entries(plan.groupOf)) {
      await tx.team.update({ where: { id: teamId }, data: { groupLabel } });
    }
    await tx.tournament.update({
      where: { id: tournamentId },
      data: { status: "IN_PROGRESS", signUpOpen: false, config: config as Prisma.InputJsonValue },
    });
    return loadAggregate(tx, tournamentId);
  });
  eventHub.publish(started.tournament.slug, { type: "tournament_updated" });
  return started;
}

/** Engine generators throw plain errors for impossible configurations; surface them as 400s. */
function generatePlan(generate: () => StagePlan): StagePlan {
  try {
    return generate();
  } catch (error) {
    throw new ServiceError(
      "VALIDATION",
      error instanceof Error ? error.message : "Could not generate fixtures",
    );
  }
}
