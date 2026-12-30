import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TournamentConfigInput } from "@/lib/tournament-config";
import type { Db, Tx } from "@/server/db";
import { setMatchStatus } from "@/server/services/match-status";
import { addHelper, removeHelper } from "@/server/services/helpers";
import { recordResult, setWithdrawn } from "@/server/services/results";
import { scheduleTournament } from "@/server/services/schedule";
import { startTournament } from "@/server/services/start-tournament";
import { addTeams, removeTeam, renameTeam, reorderTeams } from "@/server/services/teams";
import { changeFormat, prepareAdminLink, removeTournament } from "@/server/services/tournaments";
import { hashToken } from "@/server/security";
import { loadAggregate } from "@/server/repositories/tournament-repository";
import { createTestDb, type TestDb } from "./test-db";
import { makeTournament, matchesOf, teamIds } from "./fixtures";

/**
 * Two changes to one tournament at the same moment must end as if one came after the other.
 * On SQLite only one transaction runs at a time, so what is really at stake shows on PostgreSQL
 * (`npm run test:pg`).
 */
const onPostgres = Boolean(process.env.TEST_POSTGRES_URL);
const PLAIN_RACES = 5;

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

type Change = (db: Db, id: string) => Promise<unknown>;

function gate() {
  let open = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
}

/** A client whose transaction does all its work, then calls `before` instead of committing. */
function beforeCommit(db: Db, before: (tx: Tx) => Promise<void>): Db {
  const $transaction = (run: (tx: Tx) => Promise<unknown>) =>
    db.$transaction(async (tx) => {
      const result = await run(tx);
      await before(tx);
      return result;
    });
  return { $transaction } as unknown as Db;
}

const isDone = (promise: Promise<unknown>) =>
  Promise.race([promise.then(() => true), new Promise((r) => setTimeout(r, 0, false))]);

/** Wait until `change` has ended, or stands in line behind another transaction. */
async function untilWaitingOrDone(change: Promise<unknown>): Promise<"waiting" | "done"> {
  if (!onPostgres) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    return (await isDone(change)) ? "done" : "waiting";
  }
  for (;;) {
    if (await isDone(change)) return "done";
    const waiting = await t.db.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting.length > 0) return "waiting";
  }
}

/** Start `second` when `first` has read and written everything but is not saved yet. */
async function overlap(first: (db: Db) => Promise<unknown>, second: () => Promise<unknown>) {
  const written = gate();
  const release = gate();
  const db = beforeCommit(t.db, async () => {
    written.open();
    await release.opened;
  });
  const a = Promise.allSettled([first(db)]);
  await Promise.race([written.opened, a]);
  const b = Promise.allSettled([second()]);
  const state = await untilWaitingOrDone(b);
  release.open();
  return { state, results: [...(await a), ...(await b)] };
}

/** Everything that matters about a tournament, with names instead of ids. */
async function stateOf(id: string) {
  if ((await t.db.tournament.count({ where: { id } })) === 0) {
    const left = [
      await t.db.team.count({ where: { tournamentId: id } }),
      await t.db.match.count({ where: { id: { startsWith: id } } }),
      await t.db.change.count({ where: { tournamentId: id } }),
    ];
    return { status: "REMOVED", left };
  }
  const { tournament, teams, stages } = await loadAggregate(t.db, id);
  const names = new Map(teams.map((team) => [team.id, team.name]));
  const name = (teamId: string | null) => teamId && (names.get(teamId) ?? "MISSING TEAM");
  return {
    status: tournament.status,
    format: tournament.config.format,
    teams: teams.map((team) => [team.seed, team.name, team.groupLabel, team.withdrawn]),
    matches: stages
      .flatMap((s) => s.matches)
      .map((m) =>
        [
          m.id.slice(id.length + 1),
          `${name(m.homeTeamId)} - ${name(m.awayTeamId)}`,
          `${m.homeScore}:${m.awayScore} ${name(m.winnerTeamId)} ${m.status}`,
          m.scheduledAt?.toISOString(),
        ].join(" "),
      ),
    // Every result and correction that was accepted is in the history.
    changes: await t.db.change.count({ where: { tournamentId: id } }),
  };
}

/** What two changes led to: "saved" or the refusal of each, and the tournament afterwards. */
async function outcome(id: string, results: PromiseSettledResult<unknown>[]) {
  const answers = results.map((r) =>
    r.status === "fulfilled" ? "saved" : ((r.reason as { code?: string }).code ?? r.reason),
  );
  return { answers, ...(await stateOf(id)) };
}

async function prepared(
  config: TournamentConfigInput,
  teams: number,
  options: { start?: boolean; leaveOpen?: number } = {},
) {
  const { id } = await makeTournament(t.db, config, teams, options);
  await t.db.tournament.update({ where: { id }, data: { adminTokenHash: hashToken(CODE) } });
  if (options.leaveOpen !== undefined) {
    const open = await openMatches(id);
    for (const m of open.slice(0, open.length - options.leaveOpen))
      await recordResult(t.db, id, m.id, { homeScore: 2, awayScore: 1 });
  }
  return id;
}

async function openMatches(id: string) {
  const matches = Object.values(await matchesOf(t.db, id));
  return matches.filter((m) => m.status === "SCHEDULED");
}

/** A 3:1 in the match with this short id. */
const result =
  (shortId: string): Change =>
  (db, id) =>
    recordResult(db, id, `${id}-${shortId}`, { homeScore: 3, awayScore: 1 });
const start: Change = (db, id) => startTournament(db, id);
const add =
  (name: string): Change =>
  (db, id) =>
    addTeams(db, id, [name]);
const remove =
  (name: string): Change =>
  async (db, id) =>
    removeTeam(db, id, (await teamIds(t.db, id))[name]!);
const withdraw =
  (name: string): Change =>
  async (db, id) =>
    setWithdrawn(db, id, (await teamIds(t.db, id))[name]!, { withdrawn: true });
const reverseSeeds: Change = async (db, id) =>
  reorderTeams(db, id, Object.values(await teamIds(t.db, id)).reverse());
/** Set for every tournament here, because the changes know only its id. */
const CODE = "known-code";
const removal: Change = async (db, id) =>
  removeTournament(db, id, { name: "Fixture Cup", token: CODE });
const league: TournamentConfigInput = { format: "ROUND_ROBIN" };

interface Scenario {
  name: string;
  prepare: () => Promise<string>;
  /** Prepared once per run; ids are the same in every tournament except for its prefix. */
  changes: (id: string) => Promise<[Change, Change]> | [Change, Change];
}

const lastTwo = async (id: string): Promise<[Change, Change]> => {
  const [a, b] = (await openMatches(id)).map((m) => result(m.id.slice(id.length + 1)));
  return [a!, b!];
};

const SCENARIOS: Scenario[] = [
  {
    name: "the last two group results",
    prepare: () =>
      prepared({ format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2 }, 8, { leaveOpen: 2 }),
    changes: lastTwo,
  },
  {
    name: "the last two league results",
    prepare: () => prepared(league, 4, { leaveOpen: 2 }),
    changes: lastTwo,
  },
  {
    name: "the last two results of a Swiss round",
    prepare: () => prepared({ format: "SWISS", swissRounds: 3 }, 8, { leaveOpen: 2 }),
    changes: lastTwo,
  },
  {
    name: "the two semi-finals of a knockout",
    prepare: () => prepared({ format: "SINGLE_ELIM", thirdPlaceMatch: true }, 4),
    changes: lastTwo,
  },
  {
    name: "a team added while the tournament starts",
    prepare: () => prepared(league, 6, { start: false }),
    changes: () => [start, add("Late")],
  },
  {
    name: "a team removed while the tournament starts",
    prepare: () => prepared(league, 6, { start: false }),
    changes: () => [start, remove("T3")],
  },
  {
    name: "new seeds while the tournament starts",
    prepare: () => prepared({ format: "SINGLE_ELIM" }, 6, { start: false }),
    changes: () => [start, reverseSeeds],
  },
  {
    name: "another format while the tournament starts",
    prepare: () => prepared(league, 6, { start: false }),
    changes: () => [start, (db, id) => changeFormat(db, id, { format: "SINGLE_ELIM" })],
  },
  {
    name: "two starts",
    prepare: () => prepared(league, 6, { start: false }),
    changes: () => [start, start],
  },
  {
    name: "two teams added",
    prepare: () => prepared(league, 4, { start: false }),
    changes: () => [add("A"), add("B")],
  },
  {
    name: "a team added and one removed",
    prepare: () => prepared(league, 5, { start: false }),
    changes: () => [add("A"), remove("T2")],
  },
  {
    name: "two teams renamed to the same name",
    prepare: () => prepared(league, 4),
    changes: () => {
      const rename =
        (name: string): Change =>
        async (db, id) =>
          renameTeam(db, id, (await teamIds(t.db, id))[name]!, "Same");
      return [rename("T1"), rename("T2")];
    },
  },
  {
    name: "a correction and the last group result",
    prepare: () =>
      prepared({ format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 1 }, 6, { leaveOpen: 1 }),
    changes: async (id) => {
      const played = Object.values(await matchesOf(t.db, id)).find((m) => m.status === "FINISHED")!;
      const correct: Change = (db, other) =>
        recordResult(db, other, played.id.replace(id, other), {
          homeScore: 0,
          awayScore: 9,
          confirmReset: true,
        });
      return [correct, (await lastTwo(id))[0]];
    },
  },
  {
    name: "a semi-final result and a team of the other one withdrawing",
    prepare: () => prepared({ format: "SINGLE_ELIM" }, 4),
    changes: async (id) => [(await lastTwo(id))[0], withdraw("T2")],
  },
  {
    name: "a result and the removal of the tournament",
    prepare: () => prepared(league, 4),
    changes: async (id) => [(await lastTwo(id))[0], removal],
  },
  {
    name: "a team added and the removal of the tournament",
    prepare: () => prepared(league, 4, { start: false }),
    changes: () => [add("Late"), removal],
  },
  {
    name: "a start and the removal of the tournament",
    prepare: () => prepared(league, 4, { start: false }),
    changes: () => [start, removal],
  },
  {
    name: "a result and the schedule",
    prepare: () => prepared(league, 4),
    changes: async (id) => [
      (await lastTwo(id))[0],
      (db, other) =>
        scheduleTournament(db, other, {
          venues: ["Court 1"],
          startTime: "2026-06-06T10:00:00Z",
          slotMinutes: 30,
          minRestSlots: 0,
        }),
    ],
  },
  {
    name: "a result and the same match going live",
    prepare: () => prepared(league, 4),
    changes: async (id) => {
      const shortId = (await openMatches(id))[0]!.id.slice(id.length + 1);
      return [
        result(shortId),
        (db, other) => setMatchStatus(db, other, `${other}-${shortId}`, { status: "LIVE" }),
      ];
    },
  },
];

/** Run the two changes in turn, for comparison. */
async function inTurn({ prepare, changes }: Scenario, order: [0, 1] | [1, 0]) {
  const id = await prepare();
  const pair = await changes(id);
  const results: PromiseSettledResult<unknown>[] = [];
  for (const i of order) results.push(...(await Promise.allSettled([pair[i](t.db, id)])));
  return outcome(id, results);
}

describe("two changes to one tournament at the same moment", () => {
  describe.each(SCENARIOS)("$name", (scenario) => {
    it.each<[string, [0, 1] | [1, 0]]>([
      ["first", [0, 1]],
      ["second", [1, 0]],
    ])("the one that comes later sees what the %s one did", async (_, order) => {
      const id = await scenario.prepare();
      const pair = await scenario.changes(id);
      const { state, results } = await overlap(
        (db) => pair[order[0]](db, id),
        () => pair[order[1]](t.db, id),
      );
      expect(state).toBe("waiting");
      expect(await outcome(id, results)).toEqual(await inTurn(scenario, order));
    });

    it("ends the same way as one after the other, whichever wins", async () => {
      const [ab, ba] = [await inTurn(scenario, [0, 1]), await inTurn(scenario, [1, 0])];
      ba.answers.reverse();
      for (let i = 0; i < PLAIN_RACES; i++) {
        const id = await scenario.prepare();
        const pair = await scenario.changes(id);
        const results = await Promise.allSettled(pair.map((change) => change(t.db, id)));
        expect([ab, ba]).toContainEqual(await outcome(id, results));
      }
    });
  });

  it("many teams added at once get seeds without gaps or doubles", async () => {
    const id = await prepared(league, 0, { start: false });
    // More than the database engine has threads, on most computers: none may be left without one.
    const names = Array.from({ length: 40 }, (_, i) => `Team ${i}`);
    await Promise.all(names.map((name) => addTeams(t.db, id, [name])));
    const teams = await t.db.team.findMany({ where: { tournamentId: id } });
    expect(teams.map((team) => team.seed).sort((a, b) => a - b)).toEqual(
      names.map((_, i) => i + 1),
    );
    expect(teams.map((team) => team.name).sort()).toEqual([...names].sort());
  });

  it("a whole Swiss event with every round saved at once ends complete", async () => {
    const id = await prepared({ format: "SWISS", swissRounds: 4 }, 8);
    for (let round = 1; round <= 4; round++) {
      const open = await openMatches(id);
      expect(open.map((m) => m.round)).toEqual([round, round, round, round]);
      await Promise.all(
        open.map((m) => recordResult(t.db, id, m.id, { homeScore: 1, awayScore: 0 })),
      );
    }
    const { status, changes, matches } = await stateOf(id);
    expect({ status, changes, matches: matches?.length }).toEqual({
      status: "COMPLETED",
      changes: 16,
      matches: 16,
    });
  });
});

describe("a change in line while the admin link is replaced", () => {
  it.each(["a result", "a new admin link"])("is refused: %s", async (kind) => {
    const id = await prepared(league, 4);
    const admin = { id, adminTokenHash: hashToken(CODE) };
    const { results } = await overlap(
      (db) =>
        db.$transaction((tx) =>
          tx.tournament.update({ where: { id }, data: { adminTokenHash: hashToken("new") } }),
        ),
      () =>
        kind === "a result"
          ? recordResult(t.db, admin, `${id}-r1m1`, { homeScore: 3, awayScore: 1 })
          : prepareAdminLink(t.db, admin),
    );
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    expect(results[1]).toMatchObject({ reason: { code: "UNAUTHORIZED" } });
    expect((await stateOf(id)).changes).toBe(0);
    expect(await t.db.tournament.findUnique({ where: { id } })).toMatchObject({
      adminTokenHash: hashToken("new"),
      pendingTokenHash: null,
    });
  });
});

describe("a change of a helper in line while their link is removed", () => {
  it("is refused", async () => {
    const id = await prepared(league, 4);
    const { helper } = await addHelper(t.db, id, { name: "Sam", role: "SCORER" });
    const admin = { id, helper: { id: helper.id, name: "Sam", role: "SCORER" as const } };
    const { results } = await overlap(
      (db) => removeHelper(db, id, helper.id),
      () => recordResult(t.db, admin, `${id}-r1m1`, { homeScore: 3, awayScore: 1 }),
    );
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
    expect(results[1]).toMatchObject({ reason: { code: "UNAUTHORIZED" } });
    expect((await stateOf(id)).changes).toBe(0);
  });
});

describe("when a change fails", () => {
  it("saves nothing of it, and the one in line goes on", async () => {
    const id = await prepared(league, 4, { leaveOpen: 2 });
    const [a, b] = await lastTwo(id);
    const before = await stateOf(id);
    const failing = beforeCommit(t.db, async () => {
      throw new Error("lost");
    });
    await expect(a(failing, id)).rejects.toThrow("lost");
    expect(await stateOf(id)).toEqual(before);
    const results = await Promise.allSettled([a(failing, id), b(t.db, id)]);
    expect(results.map((r) => r.status)).toEqual(["rejected", "fulfilled"]);
    await a(t.db, id);
    expect(await stateOf(id)).toMatchObject({ status: "COMPLETED", changes: 6 });
  });
});

describe.runIf(onPostgres)("on PostgreSQL", () => {
  it("does not hold up a change to another tournament", async () => {
    const [one, two] = [await prepared(league, 4, { leaveOpen: 1 }), await prepared(league, 4)];
    const [last] = await lastTwo(one);
    const [other] = await lastTwo(two);
    const { state, results } = await overlap(
      (db) => last(db, one),
      () => other(t.db, two),
    );
    expect(state).toBe("done");
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
    expect((await stateOf(one)).status).toBe("COMPLETED");
    expect((await stateOf(two)).changes).toBe(1);
  });

  it("does not hold up readers", async () => {
    const id = await prepared(league, 4, { leaveOpen: 1 });
    const [last] = await lastTwo(id);
    const { state } = await overlap(
      (db) => last(db, id),
      () => loadAggregate(t.db, id),
    );
    expect(state).toBe("done");
  });

  it("goes on when the connection of the one before it is lost", async () => {
    const id = await prepared(league, 4, { leaveOpen: 2 });
    const [a, b] = await lastTwo(id);
    const lost = gate();
    let pid = 0;
    const db = beforeCommit(t.db, async (tx) => {
      [{ pid }] = (await tx.$queryRaw`SELECT pg_backend_pid() AS pid`) as [{ pid: number }];
      lost.open();
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    const first = Promise.allSettled([a(db, id)]);
    await lost.opened;
    const second = b(t.db, id);
    expect(await untilWaitingOrDone(second)).toBe("waiting");
    await t.db.$queryRaw`SELECT pg_terminate_backend(${pid}::int)`;
    await second;
    expect((await first)[0].status).toBe("rejected");
    expect(await stateOf(id)).toMatchObject({ status: "IN_PROGRESS", changes: 5 });
    await a(t.db, id);
    expect(await stateOf(id)).toMatchObject({ status: "COMPLETED", changes: 6 });
  });

  it("gives up after 10 seconds with a clear answer, and works again afterwards", async () => {
    const id = await prepared(league, 4, { leaveOpen: 2 });
    const [a, b] = await lastTwo(id);
    const written = gate();
    const release = gate();
    const first = t.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "Tournament" WHERE "id" = ${id} FOR UPDATE`;
        written.open();
        await release.opened;
      },
      { timeout: 30_000 },
    );
    await written.opened;
    const before = await stateOf(id);
    await expect(b(t.db, id)).rejects.toMatchObject({ code: "BUSY", status: 503 });
    expect(await stateOf(id)).toEqual(before);
    release.open();
    await first;
    await a(t.db, id);
    await b(t.db, id);
    expect((await stateOf(id)).status).toBe("COMPLETED");
  }, 40_000);
});
