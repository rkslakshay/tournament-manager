// `node scripts/check-sqlite.mjs <file> [<earlier file>]`: is a SQLite database whole, and does it
// still hold everything the earlier one held? It opens both read-only and changes nothing.
// Used by the runbook in docs/DEPLOYMENT.md.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const quoted = (name) => `"${name.replaceAll('"', '""')}"`;

/** Tables the app fills; Prisma's own list of migrations is judged separately. */
const tablesOf = (db) =>
  db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '_prisma_migrations' ORDER BY name",
    )
    .all()
    .map((t) => t.name);

const columnsOf = (db, table) =>
  db
    .prepare(`PRAGMA table_info(${quoted(table)})`)
    .all()
    .map((c) => c.name);

/** Every row as text, sorted, so that the order in the file does not matter. */
function rowsOf(db, table, columns) {
  const statement = db.prepare(`SELECT ${columns.map(quoted).join(", ")} FROM ${quoted(table)}`);
  statement.setReadBigInts(true);
  return statement
    .all()
    .map((row) =>
      JSON.stringify(Object.values(row), (_, v) => (typeof v === "bigint" ? `${v}n` : v)),
    )
    .sort();
}

/**
 * What is in the file and what is wrong with it.
 * @returns {{ sha256: string, counts: Record<string, number>, migrations: number, problems: string[] }}
 */
export function checkSqlite(file, earlierFile) {
  for (const path of [file, earlierFile]) {
    if (path === undefined) continue;
    if (!existsSync(path)) throw new Error(`No such file: ${path}`);
    // The app makes such a file when it is started while its database is missing.
    if (statSync(path).size === 0) throw new Error(`${path} is empty (0 bytes)`);
    // Half of an interrupted change may be in the file; only together are the two a database.
    for (const side of ["-journal", "-wal"])
      if (existsSync(path + side))
        throw new Error(`${path}${side} exists: see "Recovery" in docs/DEPLOYMENT.md`);
  }
  const problems = [];
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    for (const { integrity_check: result } of db.prepare("PRAGMA integrity_check").all())
      if (result !== "ok") problems.push(`integrity: ${result}`);
    const broken = db.prepare("PRAGMA foreign_key_check").all().length;
    if (broken > 0) problems.push(`${broken} rows refer to a row that does not exist`);

    const tables = tablesOf(db);
    const counts = Object.fromEntries(
      tables.map((t) => [t, db.prepare(`SELECT count(*) AS n FROM ${quoted(t)}`).get().n]),
    );
    const migrations = db
      .prepare("SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations")
      .all();
    for (const m of migrations)
      if (m.finished_at === null && m.rolled_back_at === null)
        problems.push(`migration not finished: ${m.migration_name}`);

    if (earlierFile !== undefined) problems.push(...lostSince(db, tables, earlierFile));
    return {
      sha256: createHash("sha256").update(readFileSync(file)).digest("hex"),
      counts,
      migrations: migrations.filter((m) => m.finished_at !== null).length,
      problems,
    };
  } finally {
    db.close();
  }
}

/** Compares the columns the earlier file had, so that new columns and tables are no problem. */
function lostSince(db, tables, earlierFile) {
  const problems = [];
  const earlier = new DatabaseSync(earlierFile, { readOnly: true });
  try {
    for (const table of tablesOf(earlier)) {
      if (!tables.includes(table)) {
        problems.push(`table gone: ${table}`);
        continue;
      }
      const columns = columnsOf(earlier, table);
      const now = columnsOf(db, table);
      const gone = columns.filter((c) => !now.includes(c));
      if (gone.length > 0) problems.push(`columns gone from ${table}: ${gone.join(", ")}`);
      else if (rowsOf(db, table, columns).join("\n") !== rowsOf(earlier, table, columns).join("\n"))
        problems.push(`rows differ: ${table}`);
    }
  } finally {
    earlier.close();
  }
  return problems;
}

// Run as a script (not when imported by the test).
if (process.argv[1]?.endsWith("check-sqlite.mjs")) {
  const [file, earlierFile] = process.argv.slice(2);
  try {
    if (!file) throw new Error("Usage: node scripts/check-sqlite.mjs <file> [<earlier file>]");
    const { sha256, counts, migrations, problems } = checkSqlite(file, earlierFile);
    console.log(`SHA-256     ${sha256}`);
    console.log(`Migrations  ${migrations} finished`);
    for (const [table, n] of Object.entries(counts)) console.log(`${table.padEnd(12)}${n} rows`);
    for (const problem of problems) console.error(`PROBLEM     ${problem}`);
    if (problems.length > 0) process.exitCode = 1;
    else console.log(earlierFile ? "OK: whole, and nothing of the earlier file is lost" : "OK");
  } catch (error) {
    console.error(`PROBLEM     ${error.message}`);
    process.exitCode = 1;
  }
}
