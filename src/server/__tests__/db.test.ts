import { mkdirSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb } from "../db";

describe("getDb", () => {
  beforeAll(() => {
    // Under `npm run test:pg` DATABASE_URL already points at the throwaway PostgreSQL server.
    if (process.env.TEST_POSTGRES_URL) return;
    const dir = path.join(process.cwd(), ".tmp", "test-db");
    mkdirSync(dir, { recursive: true });
    process.env.DATABASE_URL = `file:${path.join(dir, "get-db.db").split(path.sep).join("/")}`;
  });

  afterAll(() => getDb().$disconnect());

  // With a remote database every query costs a network round trip, so starting or scheduling a
  // tournament can take longer than Prisma's default transaction limit of 5 seconds.
  it("keeps a transaction open for longer than Prisma's 5 second default", async () => {
    const last = getDb().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1`;
      await new Promise((resolve) => setTimeout(resolve, 5_500));
      await tx.$queryRaw`SELECT 1`;
      return "committed";
    });
    await expect(last).resolves.toBe("committed");
  }, 15_000);
});
