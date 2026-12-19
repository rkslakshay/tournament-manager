import { hasResult } from "./match";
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
    record(home, match, match.homeScore as number, match.awayScore as number, narrow, config);
    record(away, match, match.awayScore as number, match.homeScore as number, narrow, config);
  }
  return rows;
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
  const tallies = tallyStandings(teams, matches, config);
  const ordered = rankTeams(teams, tallies, matches, config).map((id) => tallies.get(id) as Tally);
  return ordered.map((row, i) => ({ ...row, rank: i + 1 }));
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
  };
}

function record(
  row: Tally,
  match: Match,
  scored: number,
  conceded: number,
  narrow: boolean,
  config: StandingsConfig,
): void {
  // Level after a shootout: the scores match but somebody won.
  const shootout = scored === conceded ? match.winnerTeamId : null;
  row.played += 1;
  row.goalsFor += scored;
  row.goalsAgainst += conceded;
  row.goalDifference = row.goalsFor - row.goalsAgainst;
  if (scored > conceded || shootout === row.teamId) {
    row.won += 1;
    row.points += (narrow ? config.pointsForNarrowWin : undefined) ?? config.pointsForWin;
  } else if (scored < conceded || shootout !== null) {
    row.lost += 1;
    row.points += (narrow ? config.pointsForNarrowLoss : undefined) ?? config.pointsForLoss;
  } else {
    row.drawn += 1;
    row.points += config.pointsForDraw;
  }
}
