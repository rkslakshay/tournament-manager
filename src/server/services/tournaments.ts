import { Prisma } from "@prisma/client";
import { slugify } from "@/lib/slug";
import { isSameName } from "@/lib/text";
import { createTournamentBody } from "@/lib/api-schemas";
import { competitionById } from "@/lib/competitions";
import {
  tournamentConfigSchema,
  type TournamentConfig,
  type TournamentConfigInput,
} from "@/lib/tournament-config";
import { changeTournament, whyRefused, type Admin, type Db, type Tx } from "../db";
import { ServiceError } from "../errors";
import { eventHub } from "../events";
import { assertStatus, TEAM_EDITABLE } from "../lifecycle";
import { toTournamentRecord, type TournamentRecord } from "../repositories/tournament-repository";
import { generateAdminToken, hashToken, randomSuffix, tokenMatchesHash } from "../security";

export type CreateTournamentInput = {
  name: string;
  sport: string;
  config: TournamentConfigInput;
};

export interface CreatedTournament {
  tournament: TournamentRecord;
  slug: string;
  /** Returned once; only its hash is stored. */
  adminToken: string;
}

const SLUG_ATTEMPTS = 5;

/**
 * Create a tournament in REGISTRATION with a unique slug and a fresh admin token.
 * The token is returned once and stored only as a SHA-256 hash.
 */
export async function createTournament(
  db: Db,
  input: CreateTournamentInput,
): Promise<CreatedTournament> {
  const parsed = createTournamentBody.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION", "Invalid tournament", parsed.error.flatten());
  }
  const { name, sport } = parsed.data;
  const config = withOrigin(parsed.data.config);
  return withNewLink(name, async (link) => {
    const row = await db.tournament.create({
      data: { ...link, name, sport, status: "REGISTRATION", config },
    });
    return toTournamentRecord(row);
  });
}

/**
 * Create a tournament with an address nobody has yet, and a fresh admin code. `create` is called
 * again with another address in the unlikely case that somebody has it.
 */
export async function withNewLink(
  name: string,
  create: (link: { slug: string; adminTokenHash: string }) => Promise<TournamentRecord>,
): Promise<CreatedTournament> {
  const adminToken = generateAdminToken();
  const base = slugify(name);
  for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
    const slug = `${base}-${randomSuffix()}`;
    try {
      const tournament = await create({ slug, adminTokenHash: hashToken(adminToken) });
      return { tournament, slug, adminToken };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new ServiceError("INTERNAL", "Could not generate a unique slug");
}

/** Only a competition Podium knows can be named as the origin, with its own name and edition. */
function withOrigin({ basedOn, ...config }: TournamentConfig): TournamentConfig {
  if (!basedOn) return config;
  const known = competitionById(basedOn.competition);
  if (!known) throw new ServiceError("VALIDATION", "Unknown competition");
  const { id: competition, name, edition } = known;
  return { ...config, basedOn: { competition, name, edition } };
}

/**
 * Replace the format and rules. Only before the start: fixtures are made from them. What happens
 * to edited results is not part of the format, so that choice stays.
 */
export async function changeFormat(
  db: Db,
  admin: string | Admin,
  input: TournamentConfigInput,
): Promise<void> {
  const parsed = tournamentConfigSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError("VALIDATION", "Invalid format", parsed.error.flatten());
  }
  const slug = await changeTournament(db, admin, async (tx, tournamentId) => {
    const row = await tx.tournament.findUnique({ where: { id: tournamentId } });
    if (!row) throw new ServiceError("NOT_FOUND", "Tournament not found");
    const { slug, status, config } = toTournamentRecord(row);
    assertStatus(status, TEAM_EDITABLE, "The format cannot change after the start");
    await tx.tournament.update({
      where: { id: tournamentId },
      data: { config: { ...withOrigin(parsed.data), editPolicy: config.editPolicy } },
    });
    return slug;
  });
  eventHub.publish(slug, { type: "tournament_updated" });
}

/**
 * Remove a tournament for good, with its teams, matches, venues and history: the database deletes
 * every row that belongs to it. The admin code is checked again inside, because the link may have
 * been replaced while this waited for another change. There is no way back but a backup.
 */
export async function removeTournament(
  db: Db,
  tournamentId: string,
  { name, token }: { name: string; token: string | null },
): Promise<void> {
  const slug = await changeTournament(db, tournamentId, async (tx) => {
    const { slug } = await tx.tournament.findUniqueOrThrow({
      where: { id: tournamentId },
      select: { slug: true },
    });
    const tournament = await authorizeAdmin(tx, slug, token);
    if (!isSameName(name, tournament.name))
      throw new ServiceError("VALIDATION", "Type the name of the tournament exactly as it is");
    await tx.tournament.delete({ where: { id: tournamentId } });
    return slug;
  });
  eventHub.publish(slug, { type: "tournament_removed" });
}

/**
 * Load a tournament by slug and check the admin token in constant time.
 * Missing or wrong tokens get the same UNAUTHORIZED error.
 */
export async function authorizeAdmin(
  db: Tx,
  slug: string,
  token: string | null | undefined,
): Promise<TournamentRecord> {
  const row = await db.tournament.findUnique({ where: { slug } });
  if (!row) throw new ServiceError("NOT_FOUND", "Tournament not found");
  if (!token || !tokenMatchesHash(token, row.adminTokenHash)) {
    throw new ServiceError("UNAUTHORIZED", "A valid admin token is required");
  }
  return toTournamentRecord(row);
}

/**
 * First half of replacing the admin link: make a new code without changing who has access. The
 * organizer saves it, then proves it works with `activateAdminLink`. Returned once, stored hashed.
 */
export async function prepareAdminLink(db: Db, admin: string | Admin): Promise<string> {
  const token = generateAdminToken();
  if (typeof admin !== "string" && admin.helper) throw onlyOwner();
  // The code once more: one that was replaced a moment ago must not lead to a new one.
  const where = typeof admin === "string" ? { id: admin } : admin;
  const { count } = await db.tournament.updateMany({
    where,
    data: { pendingTokenHash: hashToken(token) },
  });
  if (count === 0) throw await whyRefused(db, where.id);
  return token;
}

/**
 * Second half, authorized by the new code itself: every earlier code stops working at once.
 * Safe to repeat, so a lost reply cannot lock the organizer out.
 */
export async function activateAdminLink(
  db: Db,
  slug: string,
  token: string | null | undefined,
): Promise<void> {
  const pendingTokenHash = hashToken(token ?? "");
  // One conditional write: of two racing replacements, only the latest prepared one matches.
  const { count } = await db.tournament.updateMany({
    where: { slug, pendingTokenHash },
    data: { adminTokenHash: pendingTokenHash, pendingTokenHash: null },
  });
  if (count === 0) await authorizeAdmin(db, slug, token);
}

export const onlyOwner = () =>
  new ServiceError("FORBIDDEN", "Only the owner of the tournament can do this");

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
