// `npm run test:pg`: runs the server integration tests against a real PostgreSQL server.
//
// 1. Starts a throwaway PostgreSQL (embedded-postgres, real binaries) on a free local port with a
//    random password, in .tmp/pg-data.
// 2. Generates the Prisma client from prisma/postgres/schema.prisma.
// 3. Runs `prisma migrate deploy` for real against an empty database, and compares the result with
//    the schema.
// 4. Runs the database-backed test suites with TEST_POSTGRES_URL set, so each test file gets its
//    own PostgreSQL database built from the production migrations.
// 5. Always: stops PostgreSQL, deletes its data and regenerates the SQLite client for development.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { rmSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import EmbeddedPostgres from "embedded-postgres";

// Below 49152: Windows reserves changing ranges above it, and the server then cannot start.
const port = Number(process.env.TEST_PG_PORT ?? 45329);
const password = randomBytes(16).toString("hex");
const dataDir = ".tmp/pg-data";
const base = `postgresql://postgres:${password}@localhost:${port}`;

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, ...env },
  });
  return result.status ?? 1;
}

rmSync(dataDir, { recursive: true, force: true });
const serverLog = [];
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password,
  port,
  persistent: false,
  // As on Linux and at every host. Windows would choose an encoding without most scripts.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: (line) => serverLog.push(line),
});

let status = 1;
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("migrate_check");
  const pgEnv = { DATABASE_URL: `${base}/migrate_check`, DIRECT_URL: `${base}/migrate_check` };

  status = run("npx", ["prisma", "generate", "--schema", "prisma/postgres/schema.prisma"], pgEnv);
  if (status === 0) {
    status = run(
      "npx",
      ["prisma", "migrate", "deploy", "--schema", "prisma/postgres/schema.prisma"],
      pgEnv,
    );
  }
  if (status === 0) {
    // The migrations must lead to exactly the structure the app expects.
    const schema = "prisma/postgres/schema.prisma";
    status = run(
      "npx",
      `prisma migrate diff --from-schema-datasource ${schema} --to-schema-datamodel ${schema} --exit-code`.split(
        " ",
      ),
      pgEnv,
    );
  }
  if (status === 0) {
    status = run("npx", ["vitest", "run", "src/server"], {
      ...pgEnv,
      TEST_POSTGRES_URL: `${base}/postgres`,
    });
  }
} catch (error) {
  // Rejects with nothing when the server ends at once; the reason is then in its log.
  console.error(error ?? "PostgreSQL did not start", serverLog.slice(-10).join(""));
  status = 1;
} finally {
  // Without a time limit this waits for ever for a server that is already gone. Node then finds
  // nothing left to do and ends with code 0, as if all tests had passed.
  await Promise.race([pg.stop().catch(() => {}), wait(15_000)]);
  rmSync(dataDir, { recursive: true, force: true });
  run("npx", ["prisma", "generate"]);
}
process.exit(status);
