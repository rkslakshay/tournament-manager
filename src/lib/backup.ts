import { z } from "zod";
import { MAX_MATCHES } from "@/engine/design";
import { adjustmentSchema, DECIDED_BY, matchDetailsSchema, teamBody } from "./api-schemas";
import { changeDetailSchema } from "./changes";
import { BROKEN_TEXT, isCleanText } from "./text";
import { MAX_TEAMS, tournamentConfigSchema } from "./tournament-config";

/** The file an organizer keeps of a tournament. Holds no codes and no waiting teams; the history names helpers. */

export const BACKUP_VERSION = 1;
/** Hosts refuse larger requests (Vercel: 4.5 MB). The largest league makes a file of about 1 MB. */
export const MAX_BACKUP_BYTES = 4_000_000;

const id = z.string().min(1).max(200);
const text = (max: number) => z.string().trim().min(1).max(max).refine(isCleanText, BROKEN_TEXT);
const score = z.number().int().min(0).max(999).nullable();
const time = z.string().datetime().nullable();
const count = z.number().int().min(0).max(1_000_000);

const source = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("team"), teamId: id }),
    z.object({ type: z.literal("winner"), matchId: id }),
    z.object({ type: z.literal("loser"), matchId: id }),
    z.object({ type: z.literal("groupRank"), group: z.string().max(200), rank: count }),
    z.object({ type: z.literal("bye") }),
  ])
  .nullable();

const match = z.object({
  id,
  round: count,
  position: count,
  bracket: z.enum(["WINNERS", "LOSERS", "GRAND_FINAL"]).nullable(),
  homeTeamId: id.nullable(),
  awayTeamId: id.nullable(),
  homeSource: source,
  awaySource: source,
  status: z.enum(["PENDING", "SCHEDULED", "LIVE", "FINISHED"]),
  homeScore: score,
  awayScore: score,
  winnerTeamId: id.nullable(),
  games: z
    .array(z.object({ home: score.unwrap(), away: score.unwrap() }))
    .max(9)
    .nullable(),
  details: matchDetailsSchema.nullable(),
  decidedBy: z.enum(DECIDED_BY).nullable(),
  scheduledAt: time,
  venueId: id.nullable(),
});

export const backupSchema = z.object({
  podiumBackup: z.literal(BACKUP_VERSION, "This is not a backup made by this version of Podium"),
  savedAt: z.string().datetime(),
  tournament: z.object({
    id,
    name: text(100),
    sport: text(50),
    status: z.enum(["REGISTRATION", "IN_PROGRESS", "COMPLETED"]),
    config: tournamentConfigSchema,
  }),
  teams: z
    .array(
      teamBody.extend({
        id,
        region: teamBody.shape.region.nullable(),
        rating: teamBody.shape.rating.nullable(),
        groupLabel: z.string().max(200).nullable(),
        withdrawn: z.boolean(),
        voided: z.boolean(),
        adjustments: z.array(adjustmentSchema).max(20),
      }),
    )
    .max(MAX_TEAMS),
  venues: z.array(z.object({ id, name: text(60) })).max(200),
  stages: z
    .array(
      z.object({
        id,
        order: count,
        type: z.enum(["ROUND_ROBIN", "SINGLE_ELIM", "DOUBLE_ELIM", "GROUP", "SWISS"]),
        config: z.object({
          groupLabel: z.string().max(200).nullable().default(null),
          specId: z.string().max(200).nullable().default(null),
        }),
        matches: z.array(match).max(MAX_MATCHES),
      }),
    )
    .max(500)
    .refine(
      (stages) => stages.reduce((sum, s) => sum + s.matches.length, 0) <= MAX_MATCHES,
      `A tournament can have at most ${MAX_MATCHES} matches`,
    ),
  changes: z
    .array(
      z.object({
        at: z.string().datetime(),
        kind: z.enum(["RESULT", "CORRECTION", "CLEARED", "WITHDRAWN", "REINSTATED", "POINTS"]),
        matchId: id.nullable(),
        teamId: id.nullable(),
        by: z.string().max(40).nullable(),
        detail: changeDetailSchema,
      }),
    )
    .max(500),
});
export type Backup = z.infer<typeof backupSchema>;

export const restoreBody = z.object({
  backup: backupSchema,
  /** Another name than in the file. */
  name: text(100).optional(),
  /** Only the format and the teams, to play it once more. */
  fresh: z.boolean().default(false),
});
export type RestoreBody = z.infer<typeof restoreBody>;
