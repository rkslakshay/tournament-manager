import type { Innings, Match, StandingsConfig, TeamId } from "./types";

/** Balls in an over. */
const OVER = 6;

/**
 * Read overs as written in a scorebook: "19.3" is 19 overs and 3 balls, so 117 balls. Null for
 * anything else, also for a ball number that does not exist ("19.6").
 *
 * @example
 * parseOvers("19.3"); // 117
 */
export function parseOvers(text: string): number | null {
  const parts = /^(\d{1,3})(?:\.([0-5]))?$/.exec(text.trim());
  return parts ? Number(parts[1]) * OVER + Number(parts[2] ?? 0) : null;
}

/**
 * Balls as overs, the way a scorebook has them.
 *
 * @example
 * formatOvers(117); // "19.3"
 */
export function formatOvers(balls: number): string {
  const rest = balls % OVER;
  return `${Math.floor(balls / OVER)}${rest === 0 ? "" : `.${rest}`}`;
}

/**
 * What is wrong with the overs of a match, in words for the scorer, or null. The losing side of a
 * completed match always used all its overs or was all out, so anything else is a slip. With a
 * revised target the match may have ended early, and only the limits are checked.
 *
 * @example
 * inningsProblem(innings, { home: 150, away: 148 }, 0); // null
 */
export function inningsProblem(
  innings: Innings,
  score: { home: number; away: number },
  margin: number,
): string | null {
  const { quota, target } = innings;
  for (const side of ["home", "away"] as const) {
    const limit = target?.chasing === side ? target.balls : quota;
    const { balls, allOut } = innings[side];
    if (balls > limit) return `Nobody can bat for more than ${formatOvers(limit)} overs here`;
    if (balls === 0 && (score[side] > 0 || allOut)) return "Enter the overs each side batted";
    const beaten = side === "home" ? margin <= 0 : margin >= 0;
    if (!target && beaten && balls < limit && !allOut)
      return `A side that did not win has used all ${formatOvers(limit)} overs or is all out`;
  }
  return null;
}

/** Runs and balls for and against one team. */
export interface RunTotals {
  scored: number;
  faced: number;
  conceded: number;
  bowled: number;
}

/**
 * What a match adds to the net run rate of its two teams (ICC playing conditions, clause 16.10):
 *
 * - A side that is all out is charged its full overs.
 * - With a revised target, the side batting first is credited with one run less than the target,
 *   off the overs the other side was given.
 * - A forfeit charges the side that gave up its full overs without a run. The other side's rate
 *   does not change.
 * - Matches without a result do not count, and neither does a super over.
 *
 * @example
 * runTotals(match, { ...config, overs: 20 })?.home; // { scored: 180, faced: 120, ... }
 */
export function runTotals(
  match: Match,
  config: StandingsConfig,
): { home: RunTotals; away: RunTotals } | null {
  if (config.overs === undefined || match.decidedBy === "NO_RESULT") return null;
  const nothing = { scored: 0, faced: 0, conceded: 0, bowled: 0 };
  if (match.decidedBy === "WALKOVER") {
    const gaveUp = { ...nothing, faced: config.overs * OVER };
    return match.winnerTeamId === match.homeTeamId
      ? { home: nothing, away: gaveUp }
      : { home: gaveUp, away: nothing };
  }
  const innings = match.details?.innings;
  if (!innings) return null;
  const { quota, target } = innings;
  const side = (key: "home" | "away", runs: number) => {
    if (target && target.chasing !== key) return { runs: target.runs - 1, balls: target.balls };
    const limit = target?.balls ?? quota;
    return { runs, balls: innings[key].allOut ? limit : innings[key].balls };
  };
  const home = side("home", match.homeScore as number);
  const away = side("away", match.awayScore as number);
  return {
    home: { scored: home.runs, faced: home.balls, conceded: away.runs, bowled: away.balls },
    away: { scored: away.runs, faced: away.balls, conceded: home.runs, bowled: home.balls },
  };
}

/**
 * Runs scored per over minus runs conceded per over, over all matches of each team.
 *
 * @example
 * netRunRates(["a", "b"], matches, config).get("a"); // 0.75
 */
export function netRunRates(
  teamIds: Iterable<TeamId>,
  matches: readonly Match[],
  config: StandingsConfig,
): Map<TeamId, number> {
  const totals = new Map<TeamId, RunTotals>();
  for (const id of teamIds) totals.set(id, { scored: 0, faced: 0, conceded: 0, bowled: 0 });
  for (const match of matches) {
    const sides = runTotals(match, config);
    if (!sides) continue;
    for (const [id, add] of [
      [match.homeTeamId, sides.home],
      [match.awayTeamId, sides.away],
    ] as const) {
      const sum = totals.get(id ?? "");
      if (!sum) continue;
      for (const key of ["scored", "faced", "conceded", "bowled"] as const) sum[key] += add[key];
    }
  }
  const perOver = (runs: number, balls: number) => (balls === 0 ? 0 : (runs * OVER) / balls);
  return new Map(
    [...totals].map(([id, t]) => {
      const rate = perOver(t.scored, t.faced) - perOver(t.conceded, t.bowled);
      // Rounded far below what anyone prints, so equal rates are equal numbers.
      return [id, Math.round(rate * 1e9) / 1e9];
    }),
  );
}
