import { PrismaClient } from "@prisma/client";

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
 * Shared Prisma client. Reused across hot reloads in development so we do not exhaust
 * connections.
 */
export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = new PrismaClient({ transactionOptions });
  return globalForPrisma.prisma;
}
