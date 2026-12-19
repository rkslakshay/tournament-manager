import { z } from "zod";
import { MAX_TEAMS, tournamentConfigSchema } from "./tournament-config";

/** Request bodies for every write endpoint. Shared by API routes and client forms. */

export const createTournamentBody = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  sport: z.string().trim().min(1, "Sport is required").max(50),
  config: tournamentConfigSchema,
});

export const teamName = z.string().trim().min(1, "Team name is required").max(60);

export const formatBody = z.object({ config: tournamentConfigSchema });

/** A team with the optional details a draw can use. */
export const teamBody = z.object({
  name: teamName,
  region: z.string().trim().max(40).optional(),
  rating: z.number().int().min(0).max(100_000).optional(),
});

export const addTeamsBody = z.object({
  names: z
    .array(z.union([teamName, teamBody]))
    .min(1, "Add at least one team")
    .max(MAX_TEAMS),
});

/** Correct a team's name, also after the start. */
export const renameTeamBody = z.object({ name: teamName });

/** Take a team out of a running tournament, or let it back in. */
export const withdrawnBody = z.object({ withdrawn: z.boolean() });

export const reorderTeamsBody = z.object({
  teamIds: z.array(z.string().min(1)).min(1).max(MAX_TEAMS),
});

const score = z.number().int().min(0).max(999);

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
    /** Knockouts only: EXTRA_TIME, or PENALTIES with `winnerTeamId` when level. Default REGULAR. */
    decidedBy: z.enum(["REGULAR", "EXTRA_TIME", "PENALTIES"]).optional(),
    winnerTeamId: z.string().min(1).optional(),
    confirmReset: z.boolean().optional(),
    expectedVersion: z.number().int().min(0).optional(),
  })
  .refine(
    (b) =>
      b.games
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
export const DECIDED_BY = ["REGULAR", "EXTRA_TIME", "AWAY_GOALS", "PENALTIES", "WALKOVER"] as const;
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

export type CreateTournamentBody = z.infer<typeof createTournamentBody>;
export type ResultBody = z.infer<typeof resultBody>;
export type ScheduleBody = z.infer<typeof scheduleBody>;

/** Error body returned by every endpoint on failure. */
export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
export type MatchStatusBody = z.infer<typeof matchStatusBody>;
export type ForfeitBody = z.infer<typeof forfeitBody>;
export type ClearResultBody = z.infer<typeof clearResultBody>;
