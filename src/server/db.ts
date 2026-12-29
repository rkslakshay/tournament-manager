import { Prisma, PrismaClient } from "@prisma/client";
import type { HelperRole } from "@/lib/roles";
import { notFound, ServiceError } from "./errors";

/** The Prisma client, or a transaction client inside `db.$transaction`. */
export type Db = PrismaClient;
export type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Every query inside a transaction costs a network round trip to a hosted database, and a
 * sleeping Neon database takes seconds to wake, so Prisma's defaults (2 s to open a transaction,
 * 5 s to finish it) abort the larger writes.
 */
const transactionOptions = { maxWait: 15_000, timeout: 60_000 };

/**
 * SQLite gets one connection. A second one that waits for the file blocks a whole thread of Prisma's
 * engine; on a computer with few of them, the change that holds the file then had none left to go on
 * with, and everybody waited until the limit of 5 seconds. In line for the connection, nobody blocks.
 */
export function clientOptions(url = process.env.DATABASE_URL) {
  if (!url?.startsWith("file:")) return { transactionOptions, datasourceUrl: url };
  const one = `${url}${url.includes("?") ? "&" : "?"}connection_limit=1`;
  return { transactionOptions, datasourceUrl: one };
}

/**
 * Shared Prisma client. Reused across hot reloads in development so we do not exhaust
 * connections.
 */
export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = new PrismaClient(clientOptions());
  return globalForPrisma.prisma;
}

/** SQLite has one isolation level, so its generated client does not list this one. */
const isPostgres = "ReadCommitted" in Prisma.TransactionIsolationLevel;

/**
 * Who has shown a code of a tournament: its owner, or a helper with a link of their own. Either link
 * may be replaced or cancelled before the change is made.
 */
export type Admin =
  | { id: string; adminTokenHash: string; helper?: undefined }
  | { id: string; helper: { id: string; name: string; role: HelperRole } };

/**
 * Change a tournament. Every change that depends on its state goes through here, so that changes
 * to one tournament happen one after the other: each reads what the one before it saved.
 *
 * The first statement writes the tournament's own row, and its new revision retires kept copies of
 * the public view (`services/public-view.ts`). The database then makes every other change
 * to that tournament wait, whichever server it comes from, until this one is saved, undone or its
 * connection is lost. Other tournaments and all readers go on. It is a write and not
 * `SELECT ... FOR UPDATE`, which SQLite does not have; there, every transaction has the whole file
 * to itself anyway. Read nothing that decides the change before calling this.
 *
 * For an owner that same statement asks for the code once more, so a change that was waiting when
 * the admin link was replaced is refused. A helper is looked up right after it, once nobody else can
 * change the tournament: as a condition of the statement, PostgreSQL would answer it from before the
 * wait. A bare id is for our own scripts and tests.
 */
export async function changeTournament<T>(
  db: Db,
  admin: string | Admin,
  change: (tx: Tx, tournamentId: string) => Promise<T>,
): Promise<T> {
  const helper = typeof admin === "string" ? undefined : admin.helper;
  const where =
    typeof admin === "string"
      ? { id: admin }
      : admin.helper
        ? { id: admin.id }
        : { id: admin.id, adminTokenHash: admin.adminTokenHash };
  try {
    return await db.$transaction(async (tx) => {
      // Those in line each hold a connection. On SQLite they wait for the only one (`maxWait`).
      if (isPostgres) await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;
      const { count } = await tx.tournament.updateMany({
        where,
        data: { revision: { increment: 1 } },
      });
      if (count === 0) throw await whyRefused(tx, where.id);
      if (helper && (await tx.helper.count({ where: { id: helper.id } })) === 0)
        throw await whyRefused(tx, where.id);
      return change(tx, where.id);
    });
  } catch (error) {
    if (!waitedTooLong(error)) throw error;
    throw new ServiceError(
      "BUSY",
      "Other changes are still being saved, so this one was not. Try again in a moment",
    );
  }
}

/** Why there was no tournament with this id and admin code. */
export async function whyRefused(db: Tx, id: string): Promise<ServiceError> {
  return (await db.tournament.count({ where: { id } })) === 0
    ? notFound("Tournament")
    : new ServiceError("UNAUTHORIZED", "A valid admin token is required");
}

/** The transaction never got its turn, so nothing of it was saved. */
function waitedTooLong(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientUnknownRequestError)
    return error.message.includes('"55P03"'); // PostgreSQL: lock_not_available
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  return (
    (error.code === "P2028" && error.message.includes("Unable to start a transaction")) ||
    (error.code === "P1008" && !isPostgres) // the SQLite file is locked
  );
}
