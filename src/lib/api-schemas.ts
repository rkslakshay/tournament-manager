import { z } from "zod";
import type { MatchDetails } from "@/engine/types";
import { HELPER_ROLES } from "./roles";
import { BROKEN_TEXT, isCleanText } from "./text";
import { MAX_TEAM_NAME, MAX_TEAMS, tournamentConfigSchema } from "./tournament-config";

/** Request bodies for every write endpoint. Shared by API routes and client forms. */

export const createTournamentBody = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).refine(isCleanText, BROKEN_TEXT),
  sport: z.string().trim().min(1, "Sport is required").max(50).refine(isCleanText, BROKEN_TEXT),
  config: tournamentConfigSchema,
});

export const teamName = z
  .string()
  .trim()
  .min(1, "Team name is required")
  .max(MAX_TEAM_NAME, `A team name can have at most ${MAX_TEAM_NAME} characters`)
  .refine(isCleanText, BROKEN_TEXT);

/** The name again, so that a tournament cannot be removed by accident. */
export const removeBody = z.object({ name: z.string().max(200) });

export const formatBody = z.object({ config: tournamentConfigSchema });

/** A team with the optional details a draw can use. */
export const teamBody = z.object({
  name: teamName,
  region: z.string().trim().max(40).refine(isCleanText, BROKEN_TEXT).optional(),
  rating: z.number().int().min(0).max(100_000).optional(),
});

export const addTeamsBody = z.object({
  names: z
    .array(z.union([teamName, teamBody]))
    .min(1, "Add at least one team")
    .max(MAX_TEAMS),
});

/** A team asks on the public page to take part. */
export const signUpBody = z.object({ name: teamName });

export const signUpOpenBody = z.object({ open: z.boolean() });

export const decideSignUpsBody = z.object({
  ids: z.array(z.string().min(1)).min(1).max(MAX_TEAMS),
  accept: z.boolean(),
});

/** Somebody who gets a link of their own. */
export const addHelperBody = z.object({
  name: z.string().trim().min(1, "Enter a name").max(40).refine(isCleanText, BROKEN_TEXT),
  role: z.enum(HELPER_ROLES),
});

/** Correct a team's name, also after the start. */
export const renameTeamBody = z.object({ name: teamName });

/** Take a team out of a running tournament, or let it back in. */
export const withdrawnBody = z.object({
  withdrawn: z.boolean(),
  /** Leaving: strike out everything it did from the league tables. */
  voidResults: z.boolean().optional(),
  /** Coming back: play the matches that were given to its opponents after all. */
  reopen: z.boolean().optional(),
  confirmReset: z.boolean().optional(),
});

export const adjustmentSchema = z.object({
  points: z
    .number()
    .multipleOf(0.5)
    .min(-100)
    .max(100)
    .refine((p) => p !== 0, "Enter how many points"),
  reason: z.string().trim().min(1, "Give a reason. Everyone can read it").max(120),
  /** Custom formats: id of the stage whose table it applies to. */
  stage: z.string().max(10).nullable(),
});

/** Every point adjustment of a team, replacing those it had. */
export const adjustmentsBody = z.object({
  adjustments: z.array(adjustmentSchema).max(20),
  confirmReset: z.boolean().optional(),
});

export const reorderTeamsBody = z.object({
  teamIds: z.array(z.string().min(1)).min(1).max(MAX_TEAMS),
});

const score = z.number().int().min(0).max(999);
const balls = z.number().int().min(0).max(600);
const batted = z.object({ balls, allOut: z.boolean() });

/** Overs batted, in balls. See `Innings` in the engine. */
const inningsSchema = z.object({
  quota: balls,
  home: batted,
  away: batted,
  target: z
    .object({
      chasing: z.enum(["home", "away"]),
      runs: z.number().int().min(1).max(999),
      balls: balls.min(1),
    })
    .optional(),
});
const bonusPoint = z.number().int().min(0).max(10);
const bonusSchema = z.object({ home: bonusPoint, away: bonusPoint });

/** Shape of `Match.details`. Parsing also puts the keys in one order, so details compare. */
export const matchDetailsSchema = z.object({
  innings: inningsSchema.optional(),
  bonus: bonusSchema.optional(),
  withdrawal: z.boolean().optional(),
}) satisfies z.ZodType<MatchDetails>;

export const resultBody = z
  .object({
    homeScore: score.optional(),
    awayScore: score.optional(),
    /**
     * Matches over several legs or games send these instead of a score, from the home and away
     * slots' view. Fewer than needed saves the match in progress.
     */
    games: z
      .array(z.object({ home: score, away: score }))
      .min(1)
      .max(9)
      .optional(),
    /**
     * Knockouts: EXTRA_TIME, or PENALTIES with `winnerTeamId` when level. Leagues: NO_RESULT,
     * without scores, for a match that was abandoned. Default REGULAR.
     */
    decidedBy: z.enum(["REGULAR", "EXTRA_TIME", "PENALTIES", "NO_RESULT"]).optional(),
    innings: inningsSchema.optional(),
    /** Bonus points awarded by hand. */
    bonus: bonusSchema.optional(),
    winnerTeamId: z.string().min(1).optional(),
    confirmReset: z.boolean().optional(),
    expectedVersion: z.number().int().min(0).optional(),
  })
  .refine(
    (b) =>
      b.games || b.decidedBy === "NO_RESULT"
        ? b.homeScore === undefined && b.awayScore === undefined
        : b.homeScore !== undefined && b.awayScore !== undefined,
    { message: "Enter both scores", path: ["homeScore"] },
  );

export const scheduleBody = z.object({
  venues: z.array(z.string().trim().min(1).max(60)).min(1, "Add at least one venue").max(32),
  /** ISO date-time of the first slot. */
  startTime: z.string().datetime({ offset: true }),
  slotMinutes: z
    .number()
    .int()
    .min(5)
    .max(24 * 60),
  minRestSlots: z.number().int().min(0).max(10).default(0),
});

/** Mark a match LIVE or back to SCHEDULED. Results are entered separately. */
export const matchStatusBody = z.object({
  status: z.enum(["SCHEDULED", "LIVE"]),
  expectedVersion: z.number().int().min(0).optional(),
});

/** How a finished result was decided. Null on matches without a result. */
export const DECIDED_BY = [
  "REGULAR",
  "EXTRA_TIME",
  "AWAY_GOALS",
  "PENALTIES",
  "REVISED_TARGET",
  "NO_RESULT",
  "WALKOVER",
] as const;
export type DecidedBy = (typeof DECIDED_BY)[number];

/** Record a forfeit: `teamId` gives up the match and the opponent wins by walkover. */
export const forfeitBody = z.object({
  teamId: z.string().min(1),
  confirmReset: z.boolean().optional(),
  expectedVersion: z.number().int().min(0).optional(),
});

/** Remove a result entered by mistake; the match can be played again. */
export const clearResultBody = z.object({
  confirmReset: z.boolean().optional(),
  /** Required: clearing destroys a result, so the caller must have seen the one it means. */
  expectedVersion: z.number().int().min(0),
});

export type AddHelperBody = z.infer<typeof addHelperBody>;
export type DecideSignUpsBody = z.infer<typeof decideSignUpsBody>;
export type CreateTournamentBody = z.infer<typeof createTournamentBody>;
export type ResultBody = z.infer<typeof resultBody>;
export type ScheduleBody = z.infer<typeof scheduleBody>;

/** Error body returned by every endpoint on failure. */
export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
export type MatchStatusBody = z.infer<typeof matchStatusBody>;
export type WithdrawnBody = z.infer<typeof withdrawnBody>;
export type AdjustmentsBody = z.infer<typeof adjustmentsBody>;
export type ForfeitBody = z.infer<typeof forfeitBody>;
export type ClearResultBody = z.infer<typeof clearResultBody>;
