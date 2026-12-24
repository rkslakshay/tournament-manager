import { z } from "zod";
import type { Design } from "@/engine/design";
import {
  DEFAULT_TIEBREAKERS,
  type StandingsConfig,
  type SwissEnding,
  type Tiebreaker,
} from "@/engine/types";
import { designSchema, swissEndingSchema, tieSchema } from "./design-schema";

export const FORMATS = [
  "ROUND_ROBIN",
  "SINGLE_ELIM",
  "DOUBLE_ELIM",
  "GROUP_KNOCKOUT",
  "SWISS",
  "CUSTOM",
] as const;
export type Format = (typeof FORMATS)[number];

export const FORMAT_LABELS: Record<Format, string> = {
  ROUND_ROBIN: "Round robin (league)",
  SINGLE_ELIM: "Single elimination",
  DOUBLE_ELIM: "Double elimination",
  GROUP_KNOCKOUT: "Groups + knockout",
  SWISS: "Swiss system",
  CUSTOM: "Custom format",
};

export const TIEBREAKERS = [
  "points",
  "headToHead",
  "goalDifference",
  "goalRatio",
  "goalsFor",
  "netRunRate",
  "awayGoals",
  "wins",
  "awayWins",
  "gamePointDifference",
  "gamePointRatio",
  "opponentsPoints",
  "seed",
  "alphabetical",
] as const satisfies readonly Tiebreaker[];

/** What each tiebreaker compares, in words that fit any sport. */
export const TIEBREAKER_LABELS: Record<Tiebreaker, string> = {
  points: "Points",
  headToHead: "Matches between the level teams",
  goalDifference: "Score difference",
  goalRatio: "Score ratio",
  goalsFor: "Most scored",
  netRunRate: "Net run rate",
  awayGoals: "Most scored away",
  wins: "Most wins",
  awayWins: "Most away wins",
  gamePointDifference: "Point difference within games or sets",
  gamePointRatio: "Point ratio within games or sets",
  opponentsPoints: "Strength of opponents",
  seed: "Seeding",
  alphabetical: "Name, alphabetically",
};

/** The fixed order of a Swiss table, whatever the tiebreakers of other tables. See `swissStandings`. */
export const SWISS_ORDER = [
  "points",
  "the points of their opponents (Buchholz)",
  "score difference",
  "most scored",
  "seeding",
] as const;

export const EDIT_POLICIES = ["RESET_DOWNSTREAM", "BLOCK_EDIT"] as const;
export type EditPolicy = (typeof EDIT_POLICIES)[number];

export const TOURNAMENT_STATUSES = [
  "DRAFT",
  "REGISTRATION",
  "IN_PROGRESS",
  "COMPLETED",
  "ARCHIVED",
] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 128;
/** Letters in the name of a team. */
export const MAX_TEAM_NAME = 60;

/** Halves are allowed, for chess. */
const points = z.number().multipleOf(0.5).min(-10).max(10);
const margin = z.number().int().min(1).max(999);

/** Format and rules of a tournament, stored in the `config` JSON column. */
export const tournamentConfigSchema = z
  .object({
    format: z.enum(FORMATS),
    legs: z.union([z.literal(1), z.literal(2)]).default(1),
    pointsForWin: points.default(3),
    pointsForDraw: points.default(1),
    pointsForLoss: points.default(0),
    /** For wins and losses in overtime, on penalties or by one game. Default: as any other. */
    pointsForNarrowWin: points.optional(),
    pointsForNarrowLoss: points.optional(),
    /** Table points besides those for the result, as in rugby. */
    bonus: z
      .object({
        manual: z.number().int().min(0).max(10),
        lossWithin: z.object({ margin, points }).optional(),
        winBy: z.object({ margin, points }).optional(),
      })
      .optional(),
    /** Overs a side bats, for sports with net run rates. Results then need the overs used. */
    overs: z.number().int().min(1).max(100).optional(),
    /** False when every match needs a winner. Default true in leagues. */
    allowDraws: z.boolean().optional(),
    tiebreakers: z
      .array(z.enum(TIEBREAKERS))
      .max(TIEBREAKERS.length)
      .refine((list) => new Set(list).size === list.length, "Tiebreakers must not repeat")
      .default([...DEFAULT_TIEBREAKERS]),
    thirdPlaceMatch: z.boolean().default(false),
    grandFinalReset: z.boolean().default(true),
    groups: z.number().int().min(1).max(32).optional(),
    advancePerGroup: z.number().int().min(1).max(8).optional(),
    /** Swiss only: number of rounds. Default (at start) ceil(log2 teams). */
    swissRounds: z.number().int().min(1).max(127).optional(),
    /** Swiss only: another way to end than after those rounds. */
    swissEnding: swissEndingSchema.optional(),
    /** How matches are decided. Two legs apply to knockout rounds only. Default: one score. */
    matchRule: tieSchema.optional(),
    /** Custom format only: the stages. */
    custom: designSchema.optional(),
    /** The real competition a custom format started from. The server fills in all but the id. */
    basedOn: z
      .object({
        competition: z.string().max(60),
        name: z.string().max(100),
        edition: z.string().max(200),
      })
      .optional(),
    editPolicy: z.enum(EDIT_POLICIES).default("RESET_DOWNSTREAM"),
    /** Score awarded when a team forfeits a match (winner–loser). */
    walkoverScore: z
      .object({ winner: z.number().int().min(1).max(99), loser: z.number().int().min(0).max(98) })
      .refine((s) => s.winner > s.loser, "The winner must score more than the loser")
      .default({ winner: 3, loser: 0 }),
  })
  .refine(
    (c) =>
      c.format !== "GROUP_KNOCKOUT" || (c.groups !== undefined && c.advancePerGroup !== undefined),
    {
      message: "Groups + knockout needs `groups` and `advancePerGroup`",
      path: ["groups"],
    },
  )
  .refine((c) => c.format !== "CUSTOM" || c.custom !== undefined, {
    message: "A custom format needs its stages",
    path: ["custom"],
  })
  .refine((c) => c.allowDraws === false || !stopsAtRecord(c), {
    message: "Swiss stages that end at a number of wins and losses need a winner in every match",
    path: ["allowDraws"],
  });

function stopsAtRecord(config: {
  format: Format;
  swissEnding?: SwissEnding;
  custom?: Design;
}): boolean {
  return config.format === "CUSTOM"
    ? !!config.custom?.stages.some((s) => s.kind === "SWISS" && s.ending?.type === "RECORD")
    : config.format === "SWISS" && config.swissEnding?.type === "RECORD";
}

export type TournamentConfig = z.infer<typeof tournamentConfigSchema>;
export type BasedOn = NonNullable<TournamentConfig["basedOn"]>;
export type TournamentConfigInput = z.input<typeof tournamentConfigSchema>;

/** Parse stored or submitted config, filling defaults. Throws a ZodError when invalid. */
export function parseTournamentConfig(value: unknown): TournamentConfig {
  return tournamentConfigSchema.parse(value);
}

/** The engine's standings settings taken from a tournament config. */
export function standingsConfigOf(config: TournamentConfig): StandingsConfig {
  return {
    pointsForWin: config.pointsForWin,
    pointsForDraw: config.pointsForDraw,
    pointsForLoss: config.pointsForLoss,
    pointsForNarrowWin: config.pointsForNarrowWin,
    pointsForNarrowLoss: config.pointsForNarrowLoss,
    bonus: config.bonus,
    overs: config.overs,
    tiebreakers: [...config.tiebreakers],
  };
}

/** True for stages that produce league tables (and therefore allow draws). */
export function isLeagueStageType(stageType: string): boolean {
  return stageType === "ROUND_ROBIN" || stageType === "GROUP" || stageType === "SWISS";
}
