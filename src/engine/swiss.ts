import { createMatch, hasResult, loserOf } from "./match";
import { orderBySeed } from "./seeding";
import { adjustTallies, tallyStandings, type Tally } from "./standings";
import type {
  Match,
  MatchId,
  StageId,
  StandingRow,
  StandingsConfig,
  SwissEnding,
  Team,
  TeamId,
} from "./types";

/** A Swiss standings row: the usual columns plus Buchholz. */
export interface SwissRow extends StandingRow {
  /** Sum of the points of every opponent actually played (byes add nothing). */
  buchholz: number;
}

export interface SwissRoundOptions {
  /** Custom formats: the stage whose point adjustments count. */
  adjustedIn?: string | null;
  /** 1-based round to pair. */
  round: number;
  stageId: StageId;
  idPrefix: string;
}

export interface SwissRound {
  matches: Match[];
  /** Pairings that repeat an earlier meeting. 0 unless no rematch-free pairing exists. */
  rematches: number;
}

/** Upper bound on backtracking steps before settling for the fewest rematches. */
const SEARCH_BUDGET = 200_000;

/**
 * Default number of Swiss rounds: enough to separate a clear winner, ceil(log2 n), capped at
 * n - 1 so nobody runs out of new opponents.
 *
 * @example
 * defaultSwissRounds(16); // 4
 */
export function defaultSwissRounds(teamCount: number): number {
  return Math.max(1, Math.min(teamCount - 1, Math.ceil(Math.log2(teamCount))));
}

/** Most rounds a Swiss stage can take: with a record to reach, every team is decided by then. */
export function swissRoundLimit(rounds: number, ending?: SwissEnding | null): number {
  return ending?.type === "RECORD" ? ending.wins + ending.losses - 1 : rounds;
}

export interface SwissAdvance {
  /** Every match afterwards. */
  matches: Match[];
  added: Match[];
  /** Matches dropped because a correction changed who was still playing in that round. */
  removed: Match[];
  complete: boolean;
}

/**
 * Pair the next round of a Swiss stage when one is due. Pairings already made stay after a
 * correction, except where teams stop at a record: then a round in which the wrong teams took
 * part is dropped with everything after it, and paired again.
 *
 * @example
 * advanceSwiss(teams, [], config, { rounds: 3, stageId: "sw", idPrefix: "" }).added; // round 1
 */
export function advanceSwiss(
  teams: readonly Team[],
  matches: readonly Match[],
  config: StandingsConfig,
  options: {
    rounds: number;
    ending?: SwissEnding | null;
    stageId: StageId;
    idPrefix: string;
    adjustedIn?: string | null;
  },
): SwissAdvance {
  const { ending } = options;
  const limit = swissRoundLimit(options.rounds, ending);
  let kept = [...matches];
  let latest = Math.max(0, ...kept.map((m) => m.round));
  if (ending?.type === "RECORD") {
    for (let round = 2; round <= latest; round++) {
      const active = activeTeams(
        teams,
        kept.filter((m) => m.round < round),
        ending,
      );
      const paired = kept
        .filter((m) => m.round === round)
        .flatMap((m) => [m.homeTeamId, m.awayTeamId].filter((t): t is TeamId => t !== null));
      if (paired.length === active.length && active.every((t) => paired.includes(t.id))) continue;
      kept = kept.filter((m) => m.round < round);
      latest = round - 1;
    }
  }
  const removed = matches.filter((m) => !kept.includes(m));
  const roundDone = kept.every((m) => m.status === "FINISHED");
  const over =
    latest >= limit ||
    (latest > 0 && roundDone && isDecided(teams, kept, config, limit - latest, options));
  if (!roundDone || over) return { matches: kept, added: [], removed, complete: roundDone && over };

  const added = pairSwissRound(
    ending?.type === "RECORD" ? activeTeams(teams, kept, ending) : teams,
    kept,
    config,
    { ...options, round: latest + 1 },
  ).matches;
  return { matches: [...kept, ...added], added, removed, complete: false };
}

/** True when no more rounds are needed, whatever the number allowed. */
function isDecided(
  teams: readonly Team[],
  matches: readonly Match[],
  config: StandingsConfig,
  roundsLeft: number,
  { ending, adjustedIn }: { ending?: SwissEnding | null; adjustedIn?: string | null },
): boolean {
  if (ending?.type === "RECORD") return activeTeams(teams, matches, ending).length < 2;
  if (ending?.type !== "CLEAR_LEADER") return false;
  const [leader, second] = swissStandings(teams, matches, config, null, [adjustedIn ?? null]);
  return (leader?.points ?? 0) > (second?.points ?? 0) + roundsLeft * bestPerMatch(config);
}

/** The most points one match can bring. */
function bestPerMatch({ pointsForWin, pointsForNarrowWin, bonus }: StandingsConfig): number {
  return (
    Math.max(pointsForWin, pointsForNarrowWin ?? pointsForWin) +
    (bonus ? bonus.manual + (bonus.winBy?.points ?? 0) : 0)
  );
}

/** Teams that have reached neither the wins nor the losses that end their stage. */
function activeTeams(
  teams: readonly Team[],
  matches: readonly Match[],
  ending: Extract<SwissEnding, { type: "RECORD" }>,
): Team[] {
  const wins = new Map<TeamId, number>();
  const losses = new Map<TeamId, number>();
  const add = (counts: Map<TeamId, number>, id: TeamId) =>
    counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const m of matches) {
    if (m.winnerTeamId === null) continue;
    add(wins, m.winnerTeamId);
    const loser = loserOf(m);
    if (loser !== null) add(losses, loser);
  }
  return teams.filter(
    (t) => (wins.get(t.id) ?? 0) < ending.wins && (losses.get(t.id) ?? 0) < ending.losses,
  );
}

/**
 * How many matches a Swiss stage has at most. With a record to reach it is the number when teams
 * meet others with the same record; a few more or fewer are possible with uneven numbers.
 *
 * @example
 * swissMatchCount(16, 5, { type: "RECORD", wins: 3, losses: 3 }); // 33
 */
export function swissMatchCount(
  teams: number,
  rounds: number,
  ending?: SwissEnding | null,
): number {
  if (ending?.type !== "RECORD") return Math.floor(teams / 2) * rounds;
  let records = Array.from({ length: teams }, () => ({ wins: 0, losses: 0 }));
  let total = 0;
  while (records.length >= 2) {
    records.sort((a, b) => b.wins - a.wins || a.losses - b.losses);
    total += Math.floor(records.length / 2);
    records = records
      .map((r, i) => (i % 2 === 0 ? { ...r, wins: r.wins + 1 } : { ...r, losses: r.losses + 1 }))
      .filter((r) => r.wins < ending.wins && r.losses < ending.losses);
  }
  return total;
}

/**
 * Swiss standings: a bye counts as a win (no goals), and ties on points are broken by Buchholz,
 * then goal difference, goals scored, seed and id, so the order is total. Where teams stop at a
 * record (`ending`), fewer losses come before all of those: 3-0 is better than 3-1. `stages` are
 * the stages whose point adjustments apply.
 *
 * @example
 * swissStandings(teams, matches, config)[0]; // { teamId, points, buchholz, rank: 1, ... }
 */
export function swissStandings(
  teams: readonly Team[],
  matches: readonly Match[],
  config: StandingsConfig,
  ending?: SwissEnding | null,
  stages: ReadonlyArray<string | null> = [null],
): SwissRow[] {
  const tallies = tallyStandings(teams, matches, config);
  for (const m of matches) {
    const byeWinner = byeWinnerOf(m);
    const row = byeWinner === null ? undefined : tallies.get(byeWinner);
    if (!row) continue;
    row.played += 1;
    row.won += 1;
    row.points += config.pointsForWin;
  }

  const opponents = opponentsByTeam(matches);
  const seedOf = new Map(teams.map((t) => [t.id, t.seed]));
  const buchholz = new Map(
    [...tallies.keys()].map((id) => [
      id,
      (opponents.get(id) ?? []).reduce((sum, o) => sum + (tallies.get(o)?.points ?? 0), 0),
    ]),
  );
  // After Buchholz, so an opponent's deduction costs nobody else.
  adjustTallies(tallies, teams, stages);
  const rows = [...tallies.values()].map((row: Tally) => ({
    ...row,
    buchholz: buchholz.get(row.teamId) as number,
  }));
  const byLosses = ending?.type === "RECORD";
  rows.sort(
    (a, b) =>
      b.points - a.points ||
      (byLosses ? a.lost - b.lost : 0) ||
      b.buchholz - a.buchholz ||
      b.goalDifference - a.goalDifference ||
      b.goalsFor - a.goalsFor ||
      (seedOf.get(a.teamId) ?? 0) - (seedOf.get(b.teamId) ?? 0) ||
      (a.teamId < b.teamId ? -1 : 1),
  );
  return rows.map((row, i) => ({ ...row, rank: i + 1 }));
}

/**
 * Pair one Swiss round (Monrad style): rank teams by the standings so far, give an odd team out
 * a bye (the lowest-ranked team that has not had one), then pair neighbours in the ranking so
 * teams meet others on similar scores. A depth-first search with backtracking avoids every
 * repeat meeting; if none is possible it falls back to the fewest rematches and reports them.
 * Home goes to the team with fewer home games so far (the higher-ranked team on a tie).
 *
 * @example
 * pairSwissRound(sixTeams, [], config, { round: 1, stageId: "sw", idPrefix: "" });
 * // round 1: seeds 1v2, 3v4, 5v6
 */
export function pairSwissRound(
  teams: readonly Team[],
  previous: readonly Match[],
  config: StandingsConfig,
  options: SwissRoundOptions,
): SwissRound {
  if (teams.length < 2) throw new Error("A Swiss tournament needs at least 2 teams");
  if (!Number.isInteger(options.round) || options.round < 1)
    throw new Error("The round must be a positive integer");

  const ordered = swissStandings(orderBySeed(teams), previous, config, null, [
    options.adjustedIn ?? null,
  ]).map((r) => r.teamId);
  const met = new Set(
    previous
      .filter(isPlayedPair)
      .map((m) => pairKey(m.homeTeamId as TeamId, m.awayTeamId as TeamId)),
  );
  const hadBye = new Set(previous.map(byeWinnerOf).filter((t): t is TeamId => t !== null));

  let byeTeam: TeamId | null = null;
  if (ordered.length % 2 === 1) {
    byeTeam =
      [...ordered].reverse().find((t) => !hadBye.has(t)) ?? (ordered[ordered.length - 1] as TeamId);
  }
  const pool = ordered.filter((t) => t !== byeTeam);

  const budget = { steps: SEARCH_BUDGET };
  const strict = pairWithoutRematches(pool, met, budget);
  const pairs = strict ?? pairFewestRematches(pool, met);
  const rematches = pairs.filter(([a, b]) => met.has(pairKey(a, b))).length;

  const homeGames = countHomeGames(previous);
  const id = (position: number): MatchId => `${options.idPrefix}sw-r${options.round}m${position}`;
  const matches = pairs.map(([a, b], i) => {
    const [home, away] = (homeGames.get(b) ?? 0) < (homeGames.get(a) ?? 0) ? [b, a] : [a, b];
    return createMatch({
      id: id(i + 1),
      stageId: options.stageId,
      round: options.round,
      position: i + 1,
      homeTeamId: home,
      awayTeamId: away,
      homeSource: { type: "team", teamId: home },
      awaySource: { type: "team", teamId: away },
    });
  });
  if (byeTeam !== null) {
    const bye = createMatch({
      id: id(pairs.length + 1),
      stageId: options.stageId,
      round: options.round,
      position: pairs.length + 1,
      homeTeamId: byeTeam,
      homeSource: { type: "team", teamId: byeTeam },
      awaySource: { type: "bye" },
    });
    matches.push({ ...bye, status: "FINISHED", winnerTeamId: byeTeam });
  }
  return { matches, rematches };
}

/** Depth-first: pair the first team with the nearest unmet team, backtracking on dead ends. */
function pairWithoutRematches(
  pool: readonly TeamId[],
  met: Set<string>,
  budget: { steps: number },
): Array<[TeamId, TeamId]> | null {
  if (pool.length === 0) return [];
  const [first, ...rest] = pool as [TeamId, ...TeamId[]];
  for (let i = 0; i < rest.length; i++) {
    if (--budget.steps < 0) return null;
    const partner = rest[i] as TeamId;
    if (met.has(pairKey(first, partner))) continue;
    const remaining = pairWithoutRematches(
      [...rest.slice(0, i), ...rest.slice(i + 1)],
      met,
      budget,
    );
    if (remaining) return [[first, partner], ...remaining];
  }
  return null;
}

/** Greedy fallback: nearest unmet partner when there is one, otherwise the nearest team. */
function pairFewestRematches(pool: readonly TeamId[], met: Set<string>): Array<[TeamId, TeamId]> {
  const left = [...pool];
  const pairs: Array<[TeamId, TeamId]> = [];
  while (left.length >= 2) {
    const first = left.shift() as TeamId;
    const index = Math.max(
      0,
      left.findIndex((t) => !met.has(pairKey(first, t))),
    );
    const [partner] = left.splice(index, 1) as [TeamId];
    pairs.push([first, partner]);
  }
  return pairs;
}

function byeWinnerOf(m: Match): TeamId | null {
  if (m.status !== "FINISHED" || hasResult(m)) return null;
  if ((m.homeTeamId === null) === (m.awayTeamId === null)) return null;
  return m.winnerTeamId;
}

function isPlayedPair(m: Match): boolean {
  return m.homeTeamId !== null && m.awayTeamId !== null;
}

function opponentsByTeam(matches: readonly Match[]): Map<TeamId, TeamId[]> {
  const opponents = new Map<TeamId, TeamId[]>();
  for (const m of matches) {
    if (!isPlayedPair(m) || !hasResult(m)) continue;
    const home = m.homeTeamId as TeamId;
    const away = m.awayTeamId as TeamId;
    opponents.set(home, [...(opponents.get(home) ?? []), away]);
    opponents.set(away, [...(opponents.get(away) ?? []), home]);
  }
  return opponents;
}

function countHomeGames(matches: readonly Match[]): Map<TeamId, number> {
  const counts = new Map<TeamId, number>();
  for (const m of matches) {
    if (isPlayedPair(m))
      counts.set(m.homeTeamId as TeamId, (counts.get(m.homeTeamId as TeamId) ?? 0) + 1);
  }
  return counts;
}

function pairKey(a: TeamId, b: TeamId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
