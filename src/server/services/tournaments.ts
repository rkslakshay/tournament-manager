import { Prisma } from "@prisma/client";
import { slugify } from "@/lib/slug";
import { createTournamentBody } from "@/lib/api-schemas";
import type { TournamentConfigInput } from "@/lib/tournament-config";
import type { Db, Tx } from "../db";
import { ServiceError } from "../errors";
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
  const { name, sport, config } = parsed.data;
  const adminToken = generateAdminToken();
  const base = slugify(name);

  for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt++) {
    const slug = `${base}-${randomSuffix()}`;
    try {
      const row = await db.tournament.create({
        data: {
          slug,
          name,
          sport,
          status: "REGISTRATION",
          adminTokenHash: hashToken(adminToken),
          config,
        },
      });
      return { tournament: toTournamentRecord(row), slug, adminToken };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new ServiceError("INTERNAL", "Could not generate a unique slug");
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
export async function prepareAdminLink(db: Db, tournamentId: string): Promise<string> {
  const token = generateAdminToken();
  await db.tournament.update({
    where: { id: tournamentId },
    data: { pendingTokenHash: hashToken(token) },
  });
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

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
