import { z } from "zod";
import type { Design, StageKind, StageSpec } from "@/engine/design";

// Our Content-Security-Policy forbids the `eval` that zod would try for speed.
z.config({ jitless: true });

export const MAX_STAGES = 12;

const place = z.number().int().min(1).max(128);
const stageId = z.string().regex(/^s[1-9]\d{0,2}$/);

/** How a match is decided: a single score, two legs, or best of several games. */
export const tieSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SINGLE") }),
  z.object({ type: z.literal("TWO_LEGS"), awayGoals: z.boolean() }),
  z.object({
    type: z.literal("BEST_OF"),
    games: z.union([z.literal(3), z.literal(5), z.literal(7), z.literal(9)]),
  }),
]);

const entrySchema = z.discriminatedUnion("from", [
  z.object({ from: z.literal("SEEDS"), first: place, last: place.nullable() }),
  z.object({ from: z.literal("PLACES"), stage: stageId, first: place, last: place }),
  z.object({
    from: z.literal("BEST"),
    stage: stageId,
    place,
    count: place,
    orLower: z.boolean().optional(),
  }),
]);

/** When a Swiss stage ends, if not after its rounds. */
export const swissEndingSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("RECORD"),
    wins: z.number().int().min(1).max(10),
    losses: z.number().int().min(1).max(10),
  }),
  z.object({ type: z.literal("CLEAR_LEADER") }),
]);

const stageSchema = z.object({
  id: stageId,
  name: z.string().trim().min(1, "Name every stage").max(40),
  kind: z.enum(["LEAGUE", "SWISS", "KNOCKOUT", "DOUBLE_ELIM"]),
  entries: z.array(entrySchema).max(8),
  tie: tieSchema,
  finalTie: tieSchema.optional(),
  draw: z.enum(["SEEDED", "POTS", "RANDOM", "REGIONAL", "BLOCKS"]),
  maxPerRegion: z.number().int().min(1).max(16).optional(),
  groups: z.number().int().min(1).max(32),
  legs: z.number().int().min(1).max(4),
  groupNames: z.array(z.string().trim().max(30)).max(32).optional(),
  crossLegs: z.number().int().min(0).max(4).optional(),
  extraMeetings: z.number().int().min(0).max(63).optional(),
  overallTable: z.boolean().optional(),
  separateWinners: z.boolean().optional(),
  carryOver: z.enum(["NONE", "HEAD_TO_HEAD", "ALL"]),
  zones: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name every marked zone").max(30),
        first: place,
        last: place,
        tone: z.enum(["UP", "DOWN"]),
      }),
    )
    .max(6),
  rounds: z.number().int().min(1).max(30),
  ending: swissEndingSchema.optional(),
  survivors: z.number().int().min(1).max(64),
  thirdPlaceMatch: z.boolean(),
  grandFinalReset: z.boolean(),
});

/**
 * Shape of a design as sent by a browser or stored in `config`. Whether it makes sense for a
 * number of teams is for `checkDesign` to say.
 */
export const designSchema = z.object({
  stages: z
    .array(stageSchema)
    .min(1, "Add a stage")
    .max(MAX_STAGES)
    .refine((s) => new Set(s.map((x) => x.id)).size === s.length, "Stage ids must not repeat"),
  drawSeed: z
    .number()
    .int()
    .min(0)
    .max(2 ** 31),
}) satisfies z.ZodType<Design>;

export const STAGE_KIND_LABELS: Record<StageKind, string> = {
  LEAGUE: "League or groups",
  SWISS: "Swiss",
  KNOCKOUT: "Knockout",
  DOUBLE_ELIM: "Double elimination",
};

/** What each kind of stage means, for people who never heard the word. */
export const STAGE_KIND_HELP: Record<StageKind, string> = {
  LEAGUE: "Everyone plays everyone, in one table or in several groups.",
  SWISS: "A few rounds, each against a team that is doing about as well. Good for many teams.",
  KNOCKOUT: "The loser of each match is out.",
  DOUBLE_ELIM: "A team is out after losing twice.",
};

/**
 * A stage with ordinary settings, to be adjusted.
 *
 * @example
 * newStage("s1", { name: "Groups", kind: "LEAGUE", groups: 4 });
 */
export function newStage(
  id: string,
  fields: Partial<StageSpec> & Pick<StageSpec, "name" | "kind">,
): StageSpec {
  return {
    id,
    entries: [],
    tie: { type: "SINGLE" },
    draw: "SEEDED",
    groups: 1,
    legs: 1,
    carryOver: "NONE",
    zones: [],
    rounds: 3,
    survivors: 1,
    thirdPlaceMatch: false,
    grandFinalReset: true,
    ...fields,
  };
}
