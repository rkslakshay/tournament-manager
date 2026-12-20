import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPublicView } from "@/server/services/public-view";
import { clearResult, forfeitMatch, recordResult } from "@/server/services/results";
import { createTestDb, type TestDb } from "./test-db";
import { makeTournament, matchesOf, teamIds } from "./fixtures";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const CLEARED = {
  status: "SCHEDULED",
  homeScore: null,
  awayScore: null,
  winnerTeamId: null,
  decidedBy: null,
};

describe("clearResult", () => {
  it("removes a result, its points, and re-opens a completed tournament", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    const match = (await matchesOf(t.db, id))["rr-r1m1"]!;
    const saved = await recordResult(t.db, id, match.id, { homeScore: 2, awayScore: 0 });
    expect(saved.status).toBe("COMPLETED");

    const outcome = await clearResult(t.db, id, match.id, { expectedVersion: 1 });
    expect(outcome).toEqual({
      changedMatchIds: [match.id],
      resetMatchIds: [],
      effects: expect.objectContaining({ slots: [], removed: 0 }),
      status: "IN_PROGRESS",
    });
    expect((await matchesOf(t.db, id))["rr-r1m1"]).toMatchObject({ ...CLEARED, version: 2 });
    const standings = (await getPublicView(t.db, slug)).stages[0]!.standings!;
    expect(standings.map((row) => row.points)).toEqual([0, 0]);
  });

  it("clears walkovers, and takes the team back out of the next round", async () => {
    const { id } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 4);
    const names = await teamIds(t.db, id);
    await forfeitMatch(t.db, id, `${id}-r1m1`, { teamId: names.T1! });
    await clearResult(t.db, id, `${id}-r1m1`, { expectedVersion: 1 });
    const matches = await matchesOf(t.db, id);
    expect(matches.r1m1).toMatchObject({ ...CLEARED, homeTeamId: names.T1 });
    expect(matches.r2m1).toMatchObject({ homeTeamId: null, status: "PENDING" });
  });

  it("asks before resetting later results, then resets them", async () => {
    const { id } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 4);
    for (const m of ["r1m1", "r1m2", "r2m1"])
      await recordResult(t.db, id, `${id}-${m}`, { homeScore: 2, awayScore: 0 });
    await expect(clearResult(t.db, id, `${id}-r1m1`, { expectedVersion: 1 })).rejects.toMatchObject(
      {
        code: "CONFIRMATION_REQUIRED",
      },
    );
    expect((await matchesOf(t.db, id)).r1m1).toMatchObject({ homeScore: 2 });
    const outcome = await clearResult(t.db, id, `${id}-r1m1`, {
      expectedVersion: 1,
      confirmReset: true,
    });
    expect(outcome.resetMatchIds).toEqual([`${id}-r2m1`]);
    expect((await matchesOf(t.db, id)).r2m1).toMatchObject({ homeScore: null, status: "PENDING" });
  });

  it("empties knockout places when a group is no longer finished", async () => {
    const { id } = await makeTournament(
      t.db,
      { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 1 },
      4,
    );
    const groupMatches = Object.values(await matchesOf(t.db, id)).filter((m) => m.homeTeamId);
    for (const m of groupMatches)
      await recordResult(t.db, id, m.id, { homeScore: 1, awayScore: 0 });
    const final = () =>
      t.db.match.findFirstOrThrow({ where: { stage: { tournamentId: id, type: "SINGLE_ELIM" } } });
    expect((await final()).status).toBe("SCHEDULED");
    await clearResult(t.db, id, groupMatches[0]!.id, { expectedVersion: 1 });
    expect((await final()).status).toBe("PENDING");
  });

  it("keeps a Swiss round that was already paired, and does not pair it twice", async () => {
    const { id } = await makeTournament(t.db, { format: "SWISS", swissRounds: 2 }, 4);
    const round1 = Object.values(await matchesOf(t.db, id));
    for (const m of round1) await recordResult(t.db, id, m.id, { homeScore: 1, awayScore: 0 });
    const paired = Object.keys(await matchesOf(t.db, id)).sort();
    expect(paired).toHaveLength(4);
    await clearResult(t.db, id, round1[0]!.id, { expectedVersion: 1 });
    await recordResult(t.db, id, round1[0]!.id, { homeScore: 0, awayScore: 1 });
    expect(Object.keys(await matchesOf(t.db, id)).sort()).toEqual(paired);
  });

  it("rejects matches without a result, byes and stale versions", async () => {
    const { id } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 3);
    await expect(clearResult(t.db, id, `${id}-r1m2`, { expectedVersion: 0 })).rejects.toMatchObject(
      {
        code: "INVALID_STATE",
      },
    );
    await expect(clearResult(t.db, id, `${id}-r1m1`, { expectedVersion: 0 })).rejects.toMatchObject(
      {
        code: "INVALID_STATE",
      },
    );
    await recordResult(t.db, id, `${id}-r1m2`, { homeScore: 1, awayScore: 0 });
    await expect(clearResult(t.db, id, `${id}-r1m2`, { expectedVersion: 0 })).rejects.toMatchObject(
      { code: "VERSION_CONFLICT" },
    );
  });
});
