import type { Innings } from "@/engine/types";
import type { DecidedBy } from "./api-schemas";

/** Ways an organizer can say a played match was decided (walkovers have their own action). */
export type PlayedDecision = Exclude<DecidedBy, "WALKOVER" | "AWAY_GOALS">;

export interface ResultClaim {
  homeScore: number;
  awayScore: number;
  decidedBy?: PlayedDecision;
  winnerTeamId?: string;
  /** Cricket after a rain rule: who was chasing how many runs. */
  target?: Innings["target"];
}

/**
 * By how much the home side won, negative for the away side. A revised target counts instead of
 * the plain score: one run short of it is a tie.
 *
 * @example
 * marginOf({ homeScore: 200, awayScore: 152, target: { chasing: "away", runs: 151, balls: 84 } }); // -2
 */
export function marginOf({ homeScore, awayScore, target }: ResultClaim): number {
  if (!target) return homeScore - awayScore;
  return target.chasing === "home" ? homeScore - target.runs + 1 : target.runs - 1 - awayScore;
}

export type ResultDecision =
  | { ok: true; winnerTeamId: string | null; decidedBy: PlayedDecision }
  | { ok: false; message: string };

/**
 * Who won a played match, and how, or why the claim is invalid.
 *
 * - Where draws are allowed (most leagues): regular time only; a level score is a draw.
 * - Where a winner is needed (knockouts, some leagues): the higher score wins (`REGULAR` or `EXTRA_TIME`). A level score needs
 *   `PENALTIES` plus the winner, who must be one of the two teams. A winner that contradicts the
 *   score is rejected.
 * - `superOver`: a level league match can also be decided that way, as in limited-overs cricket.
 * - NO_RESULT, for an abandoned match, is only for leagues with draws.
 *
 * @example
 * decideResult({ homeScore: 1, awayScore: 1, decidedBy: "PENALTIES", winnerTeamId: "b" },
 *   { homeTeamId: "a", awayTeamId: "b" }, false); // { ok: true, winnerTeamId: "b", ... }
 */
export function decideResult(
  claim: ResultClaim,
  teams: { homeTeamId: string | null; awayTeamId: string | null },
  drawsAllowed: boolean,
  superOver = false,
): ResultDecision {
  const { winnerTeamId } = claim;
  const margin = marginOf(claim);
  const level = margin === 0;
  const decidedBy = claim.decidedBy ?? (level && winnerTeamId ? "PENALTIES" : "REGULAR");
  const byScore = level ? null : margin > 0 ? teams.homeTeamId : teams.awayTeamId;
  const regular = claim.target ? "REVISED_TARGET" : "REGULAR";

  if (decidedBy === "NO_RESULT") {
    return drawsAllowed
      ? { ok: true, winnerTeamId: null, decidedBy }
      : { ok: false, message: "This match needs a winner, so it cannot end without a result" };
  }
  if (drawsAllowed && !(superOver && decidedBy === "PENALTIES")) {
    if (decidedBy !== "REGULAR" || winnerTeamId !== undefined) {
      return {
        ok: false,
        message: "League matches are decided in regular time; draws stand as draws",
      };
    }
    return { ok: true, winnerTeamId: byScore, decidedBy: regular };
  }
  if (decidedBy === "PENALTIES") {
    if (!level)
      return {
        ok: false,
        message: "Penalties only decide matches that are level after extra time",
      };
    if (!winnerTeamId) return { ok: false, message: "Say who won the penalty shoot-out" };
    if (winnerTeamId !== teams.homeTeamId && winnerTeamId !== teams.awayTeamId) {
      return { ok: false, message: "The penalty winner is not playing in this match" };
    }
    return { ok: true, winnerTeamId, decidedBy };
  }
  if (level) {
    return {
      ok: false,
      message: "This match needs a winner: draws are not allowed unless decided on penalties",
    };
  }
  if (winnerTeamId !== undefined && winnerTeamId !== byScore) {
    return { ok: false, message: "The winner must be the team with the higher score" };
  }
  return {
    ok: true,
    winnerTeamId: byScore,
    decidedBy: decidedBy === "REGULAR" ? regular : decidedBy,
  };
}
