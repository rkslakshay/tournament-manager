import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkSqlite } from "../../../scripts/check-sqlite.mjs";

describe("check-sqlite, which decides whether a migrated copy may replace a database", () => {
  let dir: string;
  let before: string;
  let after: string;

  const change = (sql: string) => {
    const db = new DatabaseSync(after);
    db.exec(sql);
    db.close();
  };

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "podium-check-"));
    before = path.join(dir, "before.db");
    after = path.join(dir, "after.db");
    const db = new DatabaseSync(before);
    db.exec(`
      CREATE TABLE "_prisma_migrations" (migration_name TEXT, finished_at DATETIME, rolled_back_at DATETIME);
      INSERT INTO "_prisma_migrations" VALUES ('init', 1, NULL);
      CREATE TABLE "Tournament" (id TEXT PRIMARY KEY, name TEXT);
      INSERT INTO "Tournament" VALUES ('a', 'Cup'), ('b', 'League');
      CREATE TABLE "Team" (id TEXT PRIMARY KEY, "tournamentId" TEXT REFERENCES "Tournament"(id));
      INSERT INTO "Team" VALUES ('t', 'a');`);
    db.close();
    copyFileSync(before, after);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("accepts new columns, new tables and another order of rows", () => {
    change(`
      ALTER TABLE "Tournament" ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE "RateLimit" (id TEXT);
      DELETE FROM "Tournament" WHERE id = 'b';
      INSERT INTO "Tournament" (id, name) VALUES ('b', 'League');`);
    const { counts, migrations, problems } = checkSqlite(after, before);
    expect(problems).toEqual([]);
    expect(counts).toEqual({ RateLimit: 0, Team: 1, Tournament: 2 });
    expect(migrations).toBe(1);
  });

  it.each([
    ["a changed value", `UPDATE "Tournament" SET name = 'Cop' WHERE id = 'a'`, "rows differ"],
    ["a lost row", `DELETE FROM "Tournament" WHERE id = 'b'`, "rows differ"],
    ["a lost column", `ALTER TABLE "Tournament" DROP COLUMN name`, "columns gone"],
    ["a lost table", `DROP TABLE "Team"`, "table gone"],
    [
      "a broken reference",
      `PRAGMA foreign_keys = OFF; UPDATE "Team" SET "tournamentId" = 'x'`,
      "does not exist",
    ],
    [
      "a migration that stopped halfway",
      `INSERT INTO "_prisma_migrations" VALUES ('next', NULL, NULL)`,
      "not finished: next",
    ],
  ])("reports %s", (_, sql, problem) => {
    change(sql);
    expect(checkSqlite(after, before).problems.join("\n")).toContain(problem);
  });

  it("refuses a missing file, an empty one and one with an unfinished write next to it", () => {
    expect(() => checkSqlite(path.join(dir, "none.db"))).toThrow("No such file");
    writeFileSync(`${after}-journal`, "x");
    expect(() => checkSqlite(after)).toThrow("-journal exists");
    writeFileSync(before, "");
    expect(() => checkSqlite(before)).toThrow("empty");
  });
});
