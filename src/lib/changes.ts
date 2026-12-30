import { z } from "zod";
import type { Match, MatchId, StageType, TeamId } from "@/engine/types";
import { championOf } from "./public-view";
import type { TournamentStatus } from "./tournament-config";

const move = z.object({ teamId: z.string(), from: z.number(), to: z.number() });
const nullableId = z.string().nullable();

/** See `Effects`. */
const effectsSchema = z.object({
  /** Teams that moved in a league table. */
  tables: z.array(z.object({ stageId: z.string(), moves: z.array(move) })),
  /** Places in later matches that went from one team to another, or became open. */
  slots: z.array(z.object({ matchId: z.string(), from: z.string(), to: nullableId })),
  /** Matches that no longer exist because a Swiss round is paired again. */
  removed: z.number(),
  champion: z.object({ from: nullableId, to: nullableId }).nullable(),
});

/** What a change did besides the result itself. */
export type Effects = z.infer<typeof effectsSchema>;

/** A tournament as far as effects can be seen. */
export interface Snapshot {
  status: TournamentStatus;
  stages: ReadonlyArray<{
    id: string;
    order: number;
    type: StageType;
    matches: readonly Match[];
    standings: ReadonlyArray<{ teamId: TeamId; rank: number }> | null;
  }>;
}

/**
 * Compare a tournament before and after a change.
 *
 * @example
 * effectsOf(before, after).tables[0]?.moves; // [{ teamId: "a", from: 1, to: 2 }, ...]
 */
export function effectsOf(before: Snapshot, after: Snapshot): Effects {
  const tables = after.stages.flatMap((stage) => {
    const old = before.stages.find((s) => s.id === stage.id)?.standings;
    const ranks = new Map(old?.map((r) => [r.teamId, r.rank]));
    const moves = (stage.standings ?? []).flatMap(({ teamId, rank }) => {
      const from = ranks.get(teamId);
      return from === undefined || from === rank ? [] : [{ teamId, from, to: rank }];
    });
    return moves.length > 0 ? [{ stageId: stage.id, moves }] : [];
  });

  const now = new Map<MatchId, Match>(after.stages.flatMap((s) => s.matches).map((m) => [m.id, m]));
  const old = before.stages.flatMap((s) => s.matches);
  const slots = old.flatMap((m) =>
    (["homeTeamId", "awayTeamId"] as const).flatMap((side) => {
      const from = m[side];
      const match = now.get(m.id);
      return !match || from === null || from === match[side]
        ? []
        : [{ matchId: m.id, from, to: match[side] }];
    }),
  );
  const from = championOf(before.stages, before.status);
  const to = championOf(after.stages, after.status);
  return {
    tables,
    slots,
    removed: old.filter((m) => !now.has(m.id)).length,
    champion: from === to ? null : { from, to },
  };
}

export type ChangeKind =
  /** A first result. */
  | "RESULT"
  /** A result that replaced another. */
  | "CORRECTION"
  | "CLEARED"
  | "WITHDRAWN"
  | "REINSTATED"
  /** Point adjustments of a team. */
  | "POINTS";

const resultRecord = z
  .object({
    homeScore: z.number().nullable(),
    awayScore: z.number().nullable(),
    winnerTeamId: nullableId,
    decidedBy: nullableId,
  })
  .nullable();

/** What is stored with a change. */
export const changeDetailSchema = z.object({
  homeTeamId: nullableId.optional(),
  awayTeamId: nullableId.optional(),
  before: resultRecord.optional(),
  after: resultRecord.optional(),
  /** For POINTS: the sum of all adjustments of the team afterwards. */
  points: z.number().optional(),
  /** For POINTS: the reasons given, joined. */
  reason: z.string().optional(),
  /** For WITHDRAWN: whether its results were struck out of the tables. */
  voided: z.boolean().optional(),
  /** Later results that were cleared because other teams play those matches now. */
  resets: z.number(),
  /** Null for a first result: that tables move then is no news. */
  effects: effectsSchema.nullable(),
});
export type ChangeDetail = z.infer<typeof changeDetailSchema>;

/** One line of a tournament's history. */
export interface ChangeEntry {
  id: string;
  at: string;
  kind: ChangeKind;
  matchId: MatchId | null;
  teamId: TeamId | null;
  /** The helper who made it, or null for the owner. */
  by: string | null;
  detail: ChangeDetail;
}
