import { signUpBody, type DecideSignUpsBody } from "@/lib/api-schemas";
import { MAX_TEAMS } from "@/lib/tournament-config";
import { changeTournament, type Admin, type Db } from "../db";
import { notFound, ServiceError } from "../errors";
import { eventHub } from "../events";
import { assertStatus, TEAM_EDITABLE } from "../lifecycle";
import { toTournamentRecord } from "../repositories/tournament-repository";
import { insertTeams, nameKey } from "./teams";

export interface SignUpEntry {
  id: string;
  name: string;
  at: string;
}

const CLOSED = "Sign-up for this tournament is closed";

/** Let teams ask on the public page to take part, or stop that. Those who wait keep waiting. */
export async function setSignUpOpen(
  db: Db,
  admin: string | Admin,
  signUpOpen: boolean,
): Promise<void> {
  const slug = await changeTournament(db, admin, async (tx, id) => {
    const row = await tx.tournament.findUniqueOrThrow({ where: { id } });
    const { slug, status } = toTournamentRecord(row);
    if (signUpOpen) assertStatus(status, TEAM_EDITABLE, "The tournament has already started");
    await tx.tournament.update({ where: { id }, data: { signUpOpen } });
    return slug;
  });
  eventHub.publish(slug, { type: "tournament_updated" });
}

/** A visitor asks for a team to take part. Nothing is public until an organizer accepts it. */
export async function signUp(db: Db, slug: string, input: { name: string }): Promise<void> {
  const { name } = signUpBody.parse(input);
  const found = await db.tournament.findUnique({
    where: { slug },
    select: { id: true, signUpOpen: true },
  });
  if (!found) throw notFound("Tournament");
  // Without a write: a closed list costs a stranger nothing and us little.
  if (!found.signUpOpen) throw new ServiceError("INVALID_STATE", CLOSED);
  await changeTournament(db, found.id, async (tx, tournamentId) => {
    const row = await tx.tournament.findUniqueOrThrow({ where: { id: tournamentId } });
    if (!row.signUpOpen) throw new ServiceError("INVALID_STATE", CLOSED);
    assertStatus(toTournamentRecord(row).status, TEAM_EDITABLE, CLOSED);
    const same = { tournamentId, nameKey: nameKey(name) };
    if ((await tx.team.count({ where: same })) + (await tx.signUp.count({ where: same })) > 0)
      throw new ServiceError("DUPLICATE", "A team with this name has already signed up");
    if ((await tx.signUp.count({ where: { tournamentId } })) >= MAX_TEAMS)
      throw new ServiceError("INVALID_STATE", "Too many teams are waiting. Ask the organizer");
    await tx.signUp.create({ data: { ...same, name } });
  });
  eventHub.publish(slug, { type: "tournament_updated" });
}

/** Teams that wait for an answer, in the order they came. */
export async function listSignUps(db: Db, tournamentId: string): Promise<SignUpEntry[]> {
  const rows = await db.signUp.findMany({
    where: { tournamentId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(({ id, name, createdAt }) => ({ id, name, at: createdAt.toISOString() }));
}

/** Take teams in, as the last seeds, or turn them down. All of the named ones or none. */
export async function decideSignUps(
  db: Db,
  admin: string | Admin,
  { ids, accept }: DecideSignUpsBody,
): Promise<void> {
  const slug = await changeTournament(db, admin, async (tx, tournamentId) => {
    const row = await tx.tournament.findUniqueOrThrow({ where: { id: tournamentId } });
    const { slug, status } = toTournamentRecord(row);
    assertStatus(status, TEAM_EDITABLE, "The tournament has already started");
    const where = { tournamentId, id: { in: ids } };
    const chosen = await tx.signUp.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (chosen.length !== new Set(ids).size)
      throw new ServiceError("NOT_FOUND", "Somebody has already answered one of these teams");
    if (accept) await insertTeams(tx, tournamentId, chosen);
    await tx.signUp.deleteMany({ where });
    return slug;
  });
  eventHub.publish(slug, { type: "tournament_updated" });
}
