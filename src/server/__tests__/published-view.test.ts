import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@/server/db";
import { loadAggregate } from "@/server/repositories/tournament-repository";
import { setMatchStatus } from "@/server/services/match-status";
import { publishedView, toPublicView } from "@/server/services/public-view";
import {
  clearResult,
  forfeitMatch,
  recordResult,
  setAdjustments,
  setWithdrawn,
} from "@/server/services/results";
import { scheduleTournament } from "@/server/services/schedule";
import { startTournament } from "@/server/services/start-tournament";
import { addTeams, removeTeam, renameTeam, reorderTeams } from "@/server/services/teams";
import { changeFormat, removeTournament } from "@/server/services/tournaments";
import { makeTournament, teamIds } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

/** The view built straight from the database, without anything kept. */
async function truth(id: string) {
  const venues = await t.db.venue.findMany({
    where: { tournamentId: id },
    orderBy: { name: "asc" },
  });
  return toPublicView(await loadAggregate(t.db, id), venues);
}

/** Another server: the same code with a memory of its own. */
async function anotherServer(): Promise<typeof publishedView> {
  vi.resetModules();
  return (await import("@/server/services/public-view")).publishedView;
}

/** Counts how often a whole tournament is loaded; `during` runs after each of these loads. */
function watched(during: () => Promise<void> = async () => {}) {
  let loads = 0;
  const db = t.db.$extends({
    query: {
      venue: {
        async findMany({ args, query }) {
          loads += 1;
          const result = await query(args);
          await during();
          return result;
        },
      },
    },
  }) as unknown as Db;
  return { db, loads: () => loads };
}

describe("publishedView", () => {
  it("shows every kind of change at once, on this and on another server", async () => {
    const other = await anotherServer();
    const { id, slug, adminToken } = await makeTournament(t.db, { format: "SWISS" }, 0, {
      start: false,
    });
    const match = (m: string) => `${id}-${m}`;
    const team = async (name: string) => (await teamIds(t.db, id))[name]!;
    const league = { format: "ROUND_ROBIN" } as const;
    const seen = new Set<string>();
    const changes: Array<[string, () => Promise<unknown>]> = [
      ["teams added", () => addTeams(t.db, id, ["A", "B", "C", "D", "E"])],
      ["team removed", async () => removeTeam(t.db, id, await team("E"))],
      ["team renamed", async () => renameTeam(t.db, id, await team("D"), "Dee")],
      [
        "teams reordered",
        async () => reorderTeams(t.db, id, Object.values(await teamIds(t.db, id)).reverse()),
      ],
      ["format changed", () => changeFormat(t.db, id, league)],
      ["started", () => startTournament(t.db, id)],
      [
        "scheduled",
        () =>
          scheduleTournament(t.db, id, {
            venues: ["Court 1"],
            startTime: "2027-01-10T10:00:00Z",
            slotMinutes: 30,
            minRestSlots: 0,
          }),
      ],
      ["match live", () => setMatchStatus(t.db, id, match("rr-r1m1"), { status: "LIVE" })],
      ["result", () => recordResult(t.db, id, match("rr-r1m1"), { homeScore: 2, awayScore: 1 })],
      [
        "correction",
        () => recordResult(t.db, id, match("rr-r1m1"), { homeScore: 0, awayScore: 1 }),
      ],
      [
        "result cleared",
        async () => {
          const where = { id: match("rr-r1m1") };
          const { version } = await t.db.match.findUniqueOrThrow({ where });
          return clearResult(t.db, id, where.id, { expectedVersion: version });
        },
      ],
      [
        "forfeit",
        async () => {
          const { homeTeamId } = await t.db.match.findUniqueOrThrow({
            where: { id: match("rr-r1m2") },
          });
          return forfeitMatch(t.db, id, match("rr-r1m2"), { teamId: homeTeamId! });
        },
      ],
      [
        "points",
        async () =>
          setAdjustments(t.db, id, await team("A"), {
            adjustments: [{ points: -3, reason: "Late", stage: null }],
          }),
      ],
      ["withdrawal", async () => setWithdrawn(t.db, id, await team("B"), { withdrawn: true })],
      [
        "reinstatement",
        async () => setWithdrawn(t.db, id, await team("B"), { withdrawn: false, reopen: true }),
      ],
      [
        "completion",
        async () => {
          const open = (await truth(id)).stages[0]!.matches.filter((m) => m.homeScore === null);
          for (const m of open) await recordResult(t.db, id, m.id, { homeScore: 1, awayScore: 0 });
        },
      ],
    ];
    seen.add((await publishedView(t.db, slug)).etag);
    for (const [name, change] of changes) {
      await other(t.db, slug);
      await change();
      const now = await publishedView(t.db, slug);
      expect(now.view, name).toEqual(await truth(id));
      expect(JSON.parse(now.json), name).toEqual(now.view);
      expect((await other(t.db, slug)).json, name).toBe(now.json);
      expect(seen, name).not.toContain(now.etag);
      seen.add(now.etag);
    }
    expect((await publishedView(t.db, slug)).view.tournament.status).toBe("COMPLETED");

    await removeTournament(t.db, id, { name: "Fixture Cup", token: adminToken });
    await expect(publishedView(t.db, slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(other(t.db, slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("loads a tournament once for many readers, and again only after a change", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 4);
    const { db, loads } = watched();
    const all = await Promise.all(Array.from({ length: 20 }, () => publishedView(db, slug)));
    await publishedView(db, slug);
    expect(loads()).toBe(1);
    expect(new Set(all.map((p) => p.json)).size).toBe(1);
    await recordResult(t.db, id, `${id}-rr-r1m1`, { homeScore: 2, awayScore: 1 });
    await publishedView(db, slug);
    expect(loads()).toBe(2);
  });

  it("reads again when a change lands in the middle, and never shows half of it", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 4);
    let once = true;
    const { db, loads } = watched(async () => {
      if (!once) return;
      once = false;
      await recordResult(t.db, id, `${id}-rr-r1m1`, { homeScore: 2, awayScore: 1 });
    });
    expect((await publishedView(db, slug)).view).toEqual(await truth(id));
    expect(loads()).toBe(2);
  });

  it("answers even when changes never stop, and does not keep that answer", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 4);
    let score = 0;
    const { db } = watched(async () => {
      score += 1;
      await recordResult(t.db, id, `${id}-rr-r1m1`, { homeScore: score, awayScore: 0 });
    });
    expect((await publishedView(db, slug)).view.tournament.slug).toBe(slug);
    expect((await publishedView(t.db, slug)).view).toEqual(await truth(id));
  });

  it("never mixes up tournaments, even one that takes over the address of another", async () => {
    const [a, b] = [
      await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2),
      await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3),
    ];
    const similar = `${a.slug}-2`;
    await t.db.tournament.update({ where: { id: b.id }, data: { slug: similar } });
    expect((await publishedView(t.db, a.slug)).view.teams).toHaveLength(2);
    expect((await publishedView(t.db, similar)).view.teams).toHaveLength(3);
    await expect(publishedView(t.db, a.slug.toUpperCase())).rejects.toThrow();

    // As `npm run db:seed` does: the same address and the same number of changes, but new.
    await removeTournament(t.db, a.id, { name: "Fixture Cup", token: a.adminToken });
    const c = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    await t.db.tournament.update({ where: { id: c.id }, data: { slug: a.slug } });
    expect((await publishedView(t.db, a.slug)).view).toEqual(await truth(c.id));
  });

  it("shows nothing internal", async () => {
    const { slug, adminToken } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    const { adminTokenHash } = await t.db.tournament.findUniqueOrThrow({ where: { slug } });
    const { json } = await publishedView(t.db, slug);
    for (const secret of [adminToken, adminTokenHash, "TokenHash", "revision", "updatedAt"])
      expect(json).not.toContain(secret);
  });
});
