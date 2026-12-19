import type { Game, TeamId } from "./types";

/** How a match is decided: one game, two legs on aggregate, or the first to win most of `games`. */
export type TieRule =
  | { type: "SINGLE" }
  | { type: "TWO_LEGS"; awayGoals: boolean }
  | { type: "BEST_OF"; games: 3 | 5 | 7 | 9 };

export interface TieClaim {
  games: readonly Game[];
  /** Set when extra time, included in the last leg's score, was needed. */
  extraTime?: boolean;
  /** Winner of a shootout after two level legs. */
  penaltiesWinnerId?: TeamId;
}

export type TieOutcome =
  | { state: "INVALID"; message: string }
  /** More legs or games are needed. */
  | { state: "OPEN" }
  | {
      state: "DECIDED";
      homeScore: number;
      awayScore: number;
      winnerTeamId: TeamId;
      decidedBy: "REGULAR" | "EXTRA_TIME" | "AWAY_GOALS" | "PENALTIES";
    };

/** Wins needed in a best-of series. @example winsNeeded(5); // 3 */
export function winsNeeded(games: number): number {
  return Math.ceil(games / 2);
}

/**
 * Who won a tie from the legs or games played so far. The final score is the aggregate over two
 * legs, or the games won in a series.
 *
 * The first leg of two is hosted by the away slot, so the better-placed home slot hosts the
 * return. Away goals, when they count, are compared before penalties.
 *
 * @example
 * decideTie({ type: "BEST_OF", games: 3 }, { games: [{ home: 21, away: 15 }, { home: 21, away: 18 }] },
 *   { homeTeamId: "a", awayTeamId: "b" }); // DECIDED, 2-0, winner "a"
 */
export function decideTie(
  rule: Exclude<TieRule, { type: "SINGLE" }>,
  claim: TieClaim,
  teams: { homeTeamId: TeamId; awayTeamId: TeamId },
): TieOutcome {
  return rule.type === "BEST_OF"
    ? decideSeries(rule.games, claim, teams)
    : decideTwoLegs(rule.awayGoals, claim, teams);
}

function decideSeries(
  length: number,
  { games, penaltiesWinnerId }: TieClaim,
  teams: { homeTeamId: TeamId; awayTeamId: TeamId },
): TieOutcome {
  if (penaltiesWinnerId !== undefined) return invalid("A series is decided by games won");
  const need = winsNeeded(length);
  let home = 0;
  let away = 0;
  for (const game of games) {
    if (home === need || away === need) return invalid("The series was already decided earlier");
    if (game.home === game.away) return invalid("Every game of a series needs a winner");
    if (game.home > game.away) home += 1;
    else away += 1;
  }
  if (home < need && away < need) return { state: "OPEN" };
  return {
    state: "DECIDED",
    homeScore: home,
    awayScore: away,
    winnerTeamId: home > away ? teams.homeTeamId : teams.awayTeamId,
    decidedBy: "REGULAR",
  };
}

function decideTwoLegs(
  awayGoals: boolean,
  { games, extraTime, penaltiesWinnerId }: TieClaim,
  { homeTeamId, awayTeamId }: { homeTeamId: TeamId; awayTeamId: TeamId },
): TieOutcome {
  const [first, second] = games;
  if (games.length > 2) return invalid("A two-legged tie has two legs");
  if (!first || !second) {
    return penaltiesWinnerId === undefined
      ? { state: "OPEN" }
      : invalid("Enter both legs before a shootout");
  }
  const homeScore = first.home + second.home;
  const awayScore = first.away + second.away;
  const decided = (
    winnerTeamId: TeamId,
    decidedBy: "REGULAR" | "EXTRA_TIME" | "AWAY_GOALS" | "PENALTIES",
  ): TieOutcome => ({ state: "DECIDED", homeScore, awayScore, winnerTeamId, decidedBy });

  const margin = homeScore - awayScore || (awayGoals ? first.home - second.away : 0);
  if (margin !== 0) {
    if (penaltiesWinnerId !== undefined) return invalid("Penalties only decide level ties");
    const by = homeScore === awayScore ? "AWAY_GOALS" : extraTime ? "EXTRA_TIME" : "REGULAR";
    return decided(margin > 0 ? homeTeamId : awayTeamId, by);
  }
  if (penaltiesWinnerId === undefined) {
    return invalid("The tie is level on aggregate. Say who won the shootout");
  }
  if (penaltiesWinnerId !== homeTeamId && penaltiesWinnerId !== awayTeamId) {
    return invalid("The shootout winner is not playing in this tie");
  }
  return decided(penaltiesWinnerId, "PENALTIES");
}

function invalid(message: string): TieOutcome {
  return { state: "INVALID", message };
}
