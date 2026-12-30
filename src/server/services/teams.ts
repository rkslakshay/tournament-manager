import type { Team } from "@/engine/types";
import { teamBody, teamName } from "@/lib/api-schemas";
import type { z } from "zod";
import { MAX_TEAMS, type TournamentStatus } from "@/lib/tournament-config";
import { changeTournament, type Admin, type Db, type Tx } from "../db";
import { ServiceError } from "../errors";
import { eventHub } from "../events";
import { assertStatus, TEAM_EDITABLE } from "../lifecycle";
import { toTeam, toTournamentRecord } from "../repositories/tournament-repository";

const BEFORE_START = {
  allowed: TEAM_EDITABLE,
  message: "Teams cannot change after the tournament has started. Record a forfeit instead.",
};
const RENAMABLE: readonly TournamentStatus[] = [...TEAM_EDITABLE, "IN_PROGRESS", "COMPLETED"];

/**
 * Add teams (in order) with the next free seeds. Names are trimmed. Duplicates, compared
 * case-insensitively within the batch and against existing teams, are rejected. Only allowed
 * before the tournament starts. A team can also come with a region and a rating, for draws.
 */
export async function addTeams(
  db: Db,
  admin: string | Admin,
  names: ReadonlyArray<string | z.input<typeof teamBody>>,
): Promise<Team[]> {
  const cleaned = names.map((n) => teamBody.safeParse(typeof n === "string" ? { name: n } : n));
  const invalid = cleaned.findIndex((r) => !r.success);
  if (invalid !== -1) throw new ServiceError("VALIDATION", `Team name #${invalid + 1} is invalid`);
  const newTeams = cleaned.map((r) => r.data as z.output<typeof teamBody>);
  if (newTeams.length === 0) throw new ServiceError("VALIDATION", "Provide at least one team");

  return withTeamChange(db, admin, (tx, tournamentId) => insertTeams(tx, tournamentId, newTeams));
}

/** Add teams with checked names as the last seeds. Refuses too many, and a name that is taken. */
export async function insertTeams(
  tx: Tx,
  tournamentId: string,
  teams: ReadonlyArray<{ name: string; region?: string; rating?: number }>,
): Promise<void> {
  const existing = await tx.team.findMany({ where: { tournamentId }, select: { name: true } });
  if (existing.length + teams.length > MAX_TEAMS) {
    throw new ServiceError("VALIDATION", `A tournament can have at most ${MAX_TEAMS} teams`);
  }
  const duplicates = findDuplicates([...existing, ...teams].map((t) => t.name));
  if (duplicates.length > 0) {
    throw new ServiceError("DUPLICATE", `Duplicate team name: ${duplicates.join(", ")}`, {
      names: duplicates,
    });
  }
  await tx.team.createMany({
    data: teams.map(({ name, region, rating }, i) => ({
      tournamentId,
      name,
      region: region || null,
      rating: rating ?? null,
      nameKey: nameKey(name),
      seed: existing.length + 1 + i,
    })),
  });
}

/** Remove a team before the start and close the gap in the seeds. */
export async function removeTeam(db: Db, admin: string | Admin, teamId: string): Promise<Team[]> {
  return withTeamChange(db, admin, async (tx, tournamentId) => {
    const deleted = await tx.team.deleteMany({ where: { id: teamId, tournamentId } });
    if (deleted.count === 0) throw new ServiceError("NOT_FOUND", "Team not found");
    const remaining = await tx.team.findMany({ where: { tournamentId }, orderBy: { seed: "asc" } });
    await writeSeeds(
      tx,
      remaining.map((t) => t.id),
    );
  });
}

/**
 * Correct a team's name. Unlike other team changes this is allowed after the start, because
 * fixtures and results refer to teams by id.
 */
export async function renameTeam(
  db: Db,
  admin: string | Admin,
  teamId: string,
  newName: string,
): Promise<Team[]> {
  const parsed = teamName.safeParse(newName);
  if (!parsed.success) throw new ServiceError("VALIDATION", "Team name is invalid");
  const name = parsed.data;
  return withTeamChange(
    db,
    admin,
    async (tx, tournamentId) => {
      const others = await tx.team.findMany({ where: { tournamentId, id: { not: teamId } } });
      if (others.some((t) => t.nameKey === nameKey(name))) {
        throw new ServiceError("DUPLICATE", `Duplicate team name: ${name}`, { names: [name] });
      }
      const { count } = await tx.team.updateMany({
        where: { id: teamId, tournamentId },
        data: { name, nameKey: nameKey(name) },
      });
      if (count === 0) throw new ServiceError("NOT_FOUND", "Team not found");
    },
    { allowed: RENAMABLE, message: "This tournament is archived" },
  );
}

/** Reseed: `teamIds` must list every team exactly once, strongest first. */
export async function reorderTeams(
  db: Db,
  admin: string | Admin,
  teamIds: readonly string[],
): Promise<Team[]> {
  return withTeamChange(db, admin, async (tx, tournamentId) => {
    const existing = await tx.team.findMany({ where: { tournamentId }, select: { id: true } });
    const known = new Set(existing.map((t) => t.id));
    const isPermutation =
      teamIds.length === known.size &&
      new Set(teamIds).size === teamIds.length &&
      teamIds.every((id) => known.has(id));
    if (!isPermutation) {
      throw new ServiceError("VALIDATION", "The new order must list every team exactly once");
    }
    await writeSeeds(tx, teamIds);
  });
}

export async function listTeams(db: Tx, tournamentId: string): Promise<Team[]> {
  const rows = await db.team.findMany({ where: { tournamentId }, orderBy: { seed: "asc" } });
  return rows.map(toTeam);
}

/** Case- and whitespace-insensitive key used for duplicate detection. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

function findDuplicates(names: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const name of names) {
    const key = nameKey(name);
    if (seen.has(key)) duplicates.add(name);
    seen.add(key);
  }
  return [...duplicates];
}

async function writeSeeds(tx: Tx, orderedIds: readonly string[]): Promise<void> {
  for (const [i, id] of orderedIds.entries()) {
    await tx.team.update({ where: { id }, data: { seed: i + 1 } });
  }
}

/**
 * Run a team change in a transaction once the tournament is confirmed editable, then tell live
 * viewers. Returns the teams by seed.
 */
async function withTeamChange(
  db: Db,
  admin: string | Admin,
  change: (tx: Tx, tournamentId: string) => Promise<void>,
  states: { allowed: readonly TournamentStatus[]; message: string } = BEFORE_START,
): Promise<Team[]> {
  const { slug, teams } = await changeTournament(db, admin, async (tx, tournamentId) => {
    const row = await tx.tournament.findUnique({ where: { id: tournamentId } });
    if (!row) throw new ServiceError("NOT_FOUND", "Tournament not found");
    const tournament = toTournamentRecord(row);
    assertStatus(tournament.status, states.allowed, states.message);
    await change(tx, tournamentId);
    return { slug: tournament.slug, teams: await listTeams(tx, tournamentId) };
  });
  eventHub.publish(slug, { type: "tournament_updated" });
  return teams;
}
