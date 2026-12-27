import type { Design } from "@/engine/design";
import type { TieRule } from "@/engine/tie";
import type {
  Adjustment,
  BonusRules,
  BracketSide,
  Game,
  Match,
  MatchDetails,
  MatchStatus,
  Source,
  StageType,
  StandingRow,
  SwissEnding,
  TeamId,
} from "@/engine/types";
import type { DecidedBy } from "./api-schemas";
import type { Basis } from "./competitions";
import type { Format, TournamentStatus } from "./tournament-config";

/** Everything a viewer needs, safe to expose publicly (no admin token or hash). */
export interface PublicView {
  tournament: {
    slug: string;
    name: string;
    sport: string;
    status: TournamentStatus;
    format: Format;
    /** The real competition a custom format came from, with what the organizer changed. */
    basis: Basis | null;
    rules: {
      legs: number;
      pointsForWin: number;
      pointsForDraw: number;
      pointsForLoss: number;
      pointsForNarrowWin: number | null;
      pointsForNarrowLoss: number | null;
      bonus: BonusRules | null;
      /** Overs a side bats, where net run rates are used. */
      overs: number | null;
      allowDraws: boolean;
      /** How matches of an ordinary format are decided; null for one score. */
      matchRule: TieRule | null;
      swissRounds: number | null;
      swissEnding: SwissEnding | null;
      walkoverScore: { winner: number; loser: number };
      tiebreakers: string[];
      thirdPlaceMatch: boolean;
      grandFinalReset: boolean;
      groups: number | null;
      advancePerGroup: number | null;
      /** The stages of a custom format. */
      custom: Design | null;
    };
    /** Teams can ask to take part. */
    signUpOpen: boolean;
    createdAt: string;
  };
  teams: PublicTeam[];
  venues: Array<{ id: string; name: string }>;
  stages: PublicStage[];
  championTeamId: TeamId | null;
  /** Winners of the tables, where the last stage has one for each group. */
  groupWinners: Array<{ stageId: string; teamId: TeamId }>;
}

/** A table row; Swiss tables also carry Buchholz. */
export type PublicStandingRow = StandingRow & { buchholz?: number };

export interface PublicTeam {
  id: TeamId;
  name: string;
  seed: number;
  groupLabel: string | null;
  region: string | null;
  rating: number | null;
  /** Left the tournament: its open matches are walkovers. */
  withdrawn: boolean;
  /** Its results count in no league table. */
  voided: boolean;
  adjustments: Adjustment[];
}

export interface PublicStage {
  id: string;
  order: number;
  type: StageType;
  groupLabel: string | null;
  /** Custom formats: the stage of the design it belongs to. */
  specId: string | null;
  /** League table for ROUND_ROBIN and GROUP stages, derived from results; null otherwise. */
  standings: PublicStandingRow[] | null;
  /** One table of all groups of this stage, with the first group of a stage that has it. */
  overall: PublicStandingRow[] | null;
  matches: PublicMatch[];
}

export interface PublicMatch {
  id: string;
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
  /** How the result was decided; null until there is a result. */
  decidedBy: DecidedBy | null;
  /** How the match is decided, and the legs or games so far if there are several. */
  rule: TieRule;
  games: Game[] | null;
  details: MatchDetails | null;
  scheduledAt: string | null;
  venueId: string | null;
  version: number;
}

/** What is needed of a stage to tell its champion. */
interface DecidedStage {
  order: number;
  type: StageType;
  standings: ReadonlyArray<{ teamId: TeamId }> | null;
  matches: ReadonlyArray<
    Pick<Match, "round" | "position" | "bracket" | "status" | "homeTeamId" | "winnerTeamId">
  >;
}

/**
 * The champion once it is decided: the knockout final's winner (the grand-final reset's
 * winner if it was played, in double elimination), or the league leader of a completed
 * round robin. Null when every group of the last stage has its own winner.
 *
 * @example
 * championOf(view.stages, "COMPLETED"); // "team-id" or null
 */
export function championOf(
  stages: readonly DecidedStage[],
  status: TournamentStatus,
): TeamId | null {
  const last = [...stages].sort((a, b) => b.order - a.order)[0];
  if (!last || last.type === "GROUP") return null;
  if (last.type === "ROUND_ROBIN" || last.type === "SWISS") {
    return status === "COMPLETED" ? (last.standings?.[0]?.teamId ?? null) : null;
  }
  if (last.type === "DOUBLE_ELIM") {
    const reset = last.matches.find((m) => m.bracket === "GRAND_FINAL" && m.round === 2);
    if (reset?.winnerTeamId) return reset.winnerTeamId;
    const first = last.matches.find((m) => m.bracket === "GRAND_FINAL" && m.round === 1);
    const resetDecided = !reset || (reset.status === "FINISHED" && reset.homeTeamId === null);
    return resetDecided ? (first?.winnerTeamId ?? null) : null;
  }
  const finalRound = Math.max(...last.matches.map((m) => m.round));
  const final = last.matches.find((m) => m.round === finalRound && m.position === 1);
  return final?.winnerTeamId ?? null;
}
