import { changeDetailSchema, type ChangeEntry, type ChangeKind } from "@/lib/changes";
import type { Db } from "../db";

/** How far back the history goes, on the admin page and in a backup. */
export const LATEST_CHANGES = 200;

/** The latest changes of a tournament, newest first. */
export async function listChanges(db: Db, tournamentId: string): Promise<ChangeEntry[]> {
  const rows = await db.change.findMany({
    where: { tournamentId },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    take: LATEST_CHANGES,
  });
  return rows.map((row) => ({
    id: row.id,
    at: row.at.toISOString(),
    kind: row.kind as ChangeKind,
    matchId: row.matchId,
    teamId: row.teamId,
    by: row.by,
    detail: changeDetailSchema.parse(row.detail),
  }));
}
