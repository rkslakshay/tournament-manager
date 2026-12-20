/**
 * Core domain types for the tournament engine.
 *
 * Every type here is a plain, serialisable object so engine functions can take and return
 * data without touching the database or the network.
 */

export type TeamId = string;
export type MatchId = string;
export type StageId = string;

/** A participant. `seed` is 1-based: seed 1 is the strongest team. */
export interface Team {
  id: TeamId;
  name: string;
  seed: number;
  groupLabel?: string | null;
  /** Its results count in no league table, as if it had never entered, and it is listed last. */
  voided?: boolean;
  /** Points given or taken away by the organizer. */
  adjustments?: readonly Adjustment[];
}

/** Points added to a team's total in one table, e.g. a deduction of 3 is `points: -3`. */
export interface Adjustment {
  points: number;
  reason: string;
  /** Custom formats: id of the `StageSpec` whose table it applies to. Otherwise null. */
  stage: string | null;
}

/** One leg or one game of a match decided over several, from the home and away slots' view. */
export interface Game {
  home: number;
  away: number;
}

/** How long each side batted, for net run rate. Overs are counted in balls, six to an over. */
export interface Innings {
  /** Balls each side was entitled to, fewer than usual when the match was shortened. */
  quota: number;
  home: { balls: number; allOut: boolean };
  away: { balls: number; allOut: boolean };
  /** Runs the chasing side needed, and its balls, after a rain rule changed them. */
  target?: { chasing: "home" | "away"; runs: number; balls: number };
}

/** What some sports record about a result besides the score. */
export interface MatchDetails {
  innings?: Innings;
  /** Bonus points awarded by hand, e.g. for four tries. */
  bonus?: { home: number; away: number };
  /** A walkover made because a team had withdrawn, not because it failed to turn up. */
  withdrawal?: boolean;
}

export type MatchStatus = "PENDING" | "SCHEDULED" | "LIVE" | "FINISHED";

export type BracketSide = "WINNERS" | "LOSERS" | "GRAND_FINAL";

export type StageType = "ROUND_ROBIN" | "SINGLE_ELIM" | "DOUBLE_ELIM" | "GROUP" | "SWISS";

/**
 * Where a match participant comes from. Brackets are a DAG of matches linked by sources.
 *
 * @example
 * const fromSemi: Source = { type: "winner", matchId: "r2m1" };
 */
export type Source =
  | { type: "team"; teamId: TeamId }
  | { type: "winner"; matchId: MatchId }
  | { type: "loser"; matchId: MatchId }
  | { type: "groupRank"; group: string; rank: number }
  | { type: "bye" };

/**
 * A match in any format.
 *
 * Bye convention: a match that is FINISHED with exactly one known team and no scores is a bye
 * (that team advances). FINISHED with no teams means "no match needed" (a double bye, or a
 * grand-final reset that was not required).
 */
export interface Match {
  id: MatchId;
  stageId: StageId;
  round: number;
  position: number;
  bracket: BracketSide | null;
  homeTeamId: TeamId | null;
  awayTeamId: TeamId | null;
  homeSource: Source | null;
  awaySource: Source | null;
  status: MatchStatus;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: TeamId | null;
  /** Legs or games of a tie. The scores above are then the aggregate, or the games won. */
  games?: Game[] | null;
  /** How the result was decided, for tables that score overtime wins differently. */
  decidedBy?: string | null;
  details?: MatchDetails | null;
}

/** A single round-robin pairing before it becomes a persisted match. */
export interface Fixture {
  round: number;
  /** From 1. Every even leg mirrors the one before with home and away swapped. */
  leg: number;
  homeTeamId: TeamId;
  awayTeamId: TeamId;
}

/** A team sitting out a round-robin round because the team count is odd. */
export interface Bye {
  round: number;
  teamId: TeamId;
}

export type Tiebreaker =
  | "points"
  | "headToHead"
  | "goalDifference"
  | "goalRatio"
  | "goalsFor"
  | "netRunRate"
  | "awayGoals"
  | "wins"
  | "awayWins"
  | "gamePointDifference"
  | "gamePointRatio"
  | "opponentsPoints"
  | "seed"
  | "alphabetical";

/** Table points on top of those for the result. Walkovers earn none. */
export interface BonusRules {
  /** Most that can be awarded by hand to one team in one match. 0 for none. */
  manual: number;
  /** For losing by at most `margin`. */
  lossWithin?: { margin: number; points: number };
  /** For winning by at least `margin`. */
  winBy?: { margin: number; points: number };
}

export interface StandingsConfig {
  pointsForWin: number;
  pointsForDraw: number;
  pointsForLoss: number;
  /** For a win, or a loss, in overtime, on penalties or by a single game. Default: as any other. */
  pointsForNarrowWin?: number;
  pointsForNarrowLoss?: number;
  bonus?: BonusRules;
  /** Overs a side bats in a full match. Set it to have net run rates. */
  overs?: number;
  /** Applied in order. Ties left after the chain are broken by team id. */
  tiebreakers: Tiebreaker[];
}

export interface StandingRow {
  teamId: TeamId;
  /** 1-based position in the table. Always unique (the tiebreaker chain is total). */
  rank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  /** Including bonus points and adjustments. */
  points: number;
  /** Bonus points won in matches. */
  bonus: number;
  /** Points given or taken away by the organizer. */
  adjustment: number;
  /** Present when the tournament is played in overs. */
  netRunRate?: number;
}

/** A stage of a tournament with its matches, as produced by a generator. */
export interface Stage {
  id: StageId;
  order: number;
  type: StageType;
  /** Group label for GROUP stages ("A", "B", ...), otherwise null. */
  groupLabel: string | null;
  /** Custom formats: id of the `StageSpec` this belongs to. */
  specId?: string | null;
  matches: Match[];
}

/**
 * When a Swiss stage ends, if not after a fixed number of rounds.
 * - RECORD: a team stops at this many wins (through) or losses (out), and only the others go on.
 * - CLEAR_LEADER: early, as soon as nobody can catch the leader any more.
 */
export type SwissEnding =
  { type: "RECORD"; wins: number; losses: number } | { type: "CLEAR_LEADER" };

export const DEFAULT_TIEBREAKERS: readonly Tiebreaker[] = [
  "points",
  "headToHead",
  "goalDifference",
  "goalsFor",
  "wins",
  "seed",
  "alphabetical",
];

export const DEFAULT_STANDINGS_CONFIG: StandingsConfig = {
  pointsForWin: 3,
  pointsForDraw: 1,
  pointsForLoss: 0,
  tiebreakers: [...DEFAULT_TIEBREAKERS],
};
