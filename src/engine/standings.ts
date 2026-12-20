import { hasResult } from "./match";
import { netRunRates } from "./net-run-rate";
import { rankTeams } from "./tiebreakers";
import type { Match, StandingRow, StandingsConfig, Team, TeamId } from "./types";

/** A standings row before it has a rank. */
export type Tally = Omit<StandingRow, "rank">;

/**
 * True when the result came from overtime, a shootout or a deciding game, which some sports
 * reward differently (volleyball 3-2, ice hockey after overtime).
 */
export function isNarrow(match: Match): boolean {
  return (
    match.decidedBy === "EXTRA_TIME" ||
    match.decidedBy === "PENALTIES" ||
    ((match.games?.length ?? 0) >= 3 &&
      Math.abs((match.homeScore as number) - (match.awayScore as number)) === 1)
  );
}

/**
 * Tally played/won/drawn/lost, goals and points for each team from finished matches.
 * Matches without a result (pending, live, byes) and matches against teams outside `teams`
 * are ignored.
 *
 * @example
 * tallyStandings(teams, [finished("a", "b", 2, 0)], config).get("a")?.points; // 3
 */
export function tallyStandings(
  teams: readonly Team[],
  matches: readonly Match[],
  config: StandingsConfig,
): Map<TeamId, Tally> {
  const rows = new Map<TeamId, Tally>(teams.map((t) => [t.id, emptyTally(t.id)]));
  for (const match of matches) {
    if (match.status !== "FINISHED" || !hasResult(match)) continue;
    const home = match.homeTeamId === null ? undefined : rows.get(match.homeTeamId);
    const away = match.awayTeamId === null ? undefined : rows.get(match.awayTeamId);
    if (!home || !away) continue;
    const narrow = isNarrow(match);
    record(home, match, true, narrow, config);
    record(away, match, false, narrow, config);
  }
  if (config.overs !== undefined) {
    const rates = netRunRates(rows.keys(), matches, config);
    for (const [id, row] of rows) row.netRunRate = rates.get(id);
  }
  return rows;
}

/**
 * Add the organizer's point adjustments to a table. `stages` are the design stages the table
 * covers; null is the one table of an ordinary format.
 *
 * @example
 * adjustTallies(tallies, [{ ...team, adjustments: [{ points: -3, reason: "", stage: null }] }], [null]);
 */
export function adjustTallies(
  tallies: Map<TeamId, Tally>,
  teams: readonly Team[],
  stages: ReadonlyArray<string | null>,
): void {
  for (const team of teams) {
    const row = tallies.get(team.id);
    if (!row) continue;
    for (const { points, stage } of team.adjustments ?? []) {
      if (!stages.includes(stage)) continue;
      row.adjustment += points;
      row.points += points;
    }
  }
}

/**
 * The matches a league table counts: none against a team whose results were struck out.
 *
 * @example
 * countedMatches([a, { ...b, voided: true }], [aBeatsB]); // []
 */
export function countedMatches(teams: readonly Team[], matches: readonly Match[]): Match[] {
  const out = new Set(teams.filter((t) => t.voided).map((t) => t.id));
  return matches.filter((m) => !out.has(m.homeTeamId ?? "") && !out.has(m.awayTeamId ?? ""));
}

/**
 * The same order with struck-out teams last.
 *
 * @example
 * voidedLast(["b", "a"], [a, { ...b, voided: true }]); // ["a", "b"]
 */
export function voidedLast(order: readonly TeamId[], teams: readonly Team[]): TeamId[] {
  const out = new Set(teams.filter((t) => t.voided).map((t) => t.id));
  return [...order.filter((id) => !out.has(id)), ...order.filter((id) => out.has(id))];
}

/**
 * Compute a ranked league table, ordered by the configured tiebreaker chain (see `rankTeams`).
 * Standings are always derived from results, never stored.
 *
 * @example
 * computeStandings(teams, matches, DEFAULT_STANDINGS_CONFIG)[0]?.teamId; // the leader
 */
export function computeStandings(
  teams: readonly Team[],
  matches: readonly Match[],
  config: StandingsConfig,
): StandingRow[] {
  const counted = countedMatches(teams, matches);
  const tallies = tallyStandings(teams, counted, config);
  adjustTallies(tallies, teams, [null]);
  return voidedLast(rankTeams(teams, tallies, counted, config), teams).map((id, i) => ({
    ...(tallies.get(id) as Tally),
    rank: i + 1,
  }));
}

function emptyTally(teamId: TeamId): Tally {
  return {
    teamId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    bonus: 0,
    adjustment: 0,
  };
}

/** The winner, which a revised target or a shootout can decide against the plain score. */
function winnerOf(match: Match): TeamId | null {
  if (match.winnerTeamId !== null || match.decidedBy === "REVISED_TARGET")
    return match.winnerTeamId;
  const margin = (match.homeScore as number) - (match.awayScore as number);
  return margin > 0 ? match.homeTeamId : margin < 0 ? match.awayTeamId : null;
}

function record(
  row: Tally,
  match: Match,
  isHome: boolean,
  narrow: boolean,
  config: StandingsConfig,
): void {
  const [scored, conceded] = (
    isHome ? [match.homeScore, match.awayScore] : [match.awayScore, match.homeScore]
  ) as [number, number];
  const winner = winnerOf(match);
  row.played += 1;
  row.goalsFor += scored;
  row.goalsAgainst += conceded;
  row.goalDifference = row.goalsFor - row.goalsAgainst;
  if (winner === row.teamId) {
    row.won += 1;
    row.points += (narrow ? config.pointsForNarrowWin : undefined) ?? config.pointsForWin;
  } else if (winner !== null) {
    row.lost += 1;
    row.points += (narrow ? config.pointsForNarrowLoss : undefined) ?? config.pointsForLoss;
  } else {
    row.drawn += 1;
    row.points += config.pointsForDraw;
  }
  const extra = bonusPoints(match, isHome, row.teamId, winner, config);
  row.bonus += extra;
  row.points += extra;
}

function bonusPoints(
  match: Match,
  isHome: boolean,
  teamId: TeamId,
  winner: TeamId | null,
  config: StandingsConfig,
): number {
  const { bonus } = config;
  if (!bonus || match.decidedBy === "WALKOVER") return 0;
  const gap = Math.abs((match.homeScore as number) - (match.awayScore as number));
  const won = winner === teamId;
  const { lossWithin, winBy } = bonus;
  let points = match.details?.bonus?.[isHome ? "home" : "away"] ?? 0;
  if (lossWithin && winner !== null && !won && gap <= lossWithin.margin)
    points += lossWithin.points;
  if (winBy && won && gap >= winBy.margin) points += winBy.points;
  return points;
}
