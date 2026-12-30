import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toPostgresSchema } from "../../../scripts/postgres-schema.mjs";

const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

describe("production PostgreSQL schema", () => {
  it("is up to date with the SQLite development schema (run `npm run db:pg:schema`)", () => {
    expect(read("prisma/postgres/schema.prisma")).toBe(
      toPostgresSchema(read("prisma/schema.prisma")),
    );
  });

  it("has a migration creating every model", () => {
    const models = [...read("prisma/schema.prisma").matchAll(/^model (\w+) \{/gm)].map((m) => m[1]);
    const root = "prisma/postgres/migrations";
    const migration = readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => read(`${root}/${entry.name}/migration.sql`))
      .join("\n");
    expect(models.length).toBeGreaterThan(0);
    for (const model of models) expect(migration).toContain(`CREATE TABLE "${model}"`);
  });

  // A push to main applies new migrations to the live database while the version before still runs.
  it("has the same migrations as SQLite, and none that loses data or breaks the running version", () => {
    const names = (root: string) =>
      readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    const withoutTime = (name: string) => name.replace(/^\d+_/, "");
    const production = names("prisma/postgres/migrations");
    expect(production.map(withoutTime)).toEqual(names("prisma/migrations").map(withoutTime));

    const risky =
      /\b(DROP|RENAME|TRUNCATE|DELETE\s+FROM|UPDATE\s+"|SET\s+DATA\s+TYPE|SET\s+NOT\s+NULL|CONCURRENTLY|COMMIT)\b|ADD COLUMN(?![^;]*DEFAULT)[^;]*NOT NULL/i;
    for (const sql of [
      'ALTER TABLE "Team" DROP COLUMN "region";',
      'ALTER TABLE "Team" RENAME COLUMN "region" TO "area";',
      'ALTER TABLE "Team" ADD COLUMN "area" TEXT NOT NULL;',
      'UPDATE "Team" SET "seed" = 1;',
    ])
      expect(sql).toMatch(risky);
    // Add a name here only after the steps in docs/DEPLOYMENT.md, "PostgreSQL: rehearse, then deploy".
    const reviewed: string[] = [];
    const found = production.filter(
      (name) =>
        !reviewed.includes(name) &&
        risky.test(read(`prisma/postgres/migrations/${name}/migration.sql`)),
    );
    expect(found).toEqual([]);
  });

  it("refuses an unexpected datasource", () => {
    expect(() => toPostgresSchema("datasource db {}")).toThrow(/Unexpected datasource/);
  });
});
