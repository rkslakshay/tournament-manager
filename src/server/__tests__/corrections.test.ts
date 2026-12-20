import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listChanges } from "@/server/services/history";
import { getPublicView } from "@/server/services/public-view";
import {
  clearResult,
  forfeitMatch,
  recordResult,
  setAdjustments,
  setWithdrawn,
} from "@/server/services/results";
import { makeTournament, matchesOf, teamIds } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const CUP = { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2 } as const;

/** Two groups of four and semi-finals, where the better seed wins every match. */
async function playedCup(upTo: "GROUPS" | "SEMIS" | "FINAL") {
  const cup = await makeTournament(t.db, CUP, 8);
  const ids = await teamIds(t.db, cup.id);
  const seed = new Map(Object.entries(ids).map(([name, id]) => [id, Number(name.slice(1))]));
  for (;;) {
    const open = Object.entries(await matchesOf(t.db, cup.id)).find(
      ([key, m]) =>
        m.status === "SCHEDULED" &&
        (key.startsWith("g") || upTo === "FINAL" || (upTo === "SEMIS" && m.round === 1)),
    )?.[1];
    if (!open) return { ...cup, ids };
    const home = seed.get(open.homeTeamId!)! < seed.get(open.awayTeamId!)!;
    await recordResult(t.db, cup.id, open.id, {
      homeScore: home ? 1 : 0,
      awayScore: home ? 0 : 1,
    });
  }
}
const between = async (id: string, a: string, b: string) =>
  Object.values(await matchesOf(t.db, id)).find(
    (m) => [m.homeTeamId, m.awayTeamId].sort().join() === [a, b].sort().join(),
  )!;

describe("correcting an old result", () => {
  it("says which teams move and who plays the next round instead, before it is done", async () => {
    const { id, slug, ids } = await playedCup("FINAL");
    expect((await getPublicView(t.db, slug)).championTeamId).toBe(ids.T1);
    // Group A is 1, 4, 5, 8. If 5 had won 9-0 against 4, then 5 would be second.
    const match = await between(id, ids.T4!, ids.T5!);
    const fiveAtHome = match.homeTeamId === ids.T5;
    const corrected = {
      homeScore: fiveAtHome ? 9 : 0,
      awayScore: fiveAtHome ? 0 : 9,
      expectedVersion: match.version,
    };
    const refusal = await recordResult(t.db, id, match.id, corrected).catch((e: unknown) => e);
    expect(refusal).toMatchObject({ code: "CONFIRMATION_REQUIRED" });
    const { effects } = (refusal as { details: { effects: Effects } }).details;
    expect(effects.tables).toHaveLength(1);
    expect(effects.tables[0]!.moves).toEqual(
      expect.arrayContaining([
        { teamId: ids.T5, from: 3, to: 2 },
        { teamId: ids.T4, from: 2, to: 3 },
      ]),
    );
    expect(effects.slots).toContainEqual(expect.objectContaining({ from: ids.T4, to: ids.T5 }));
    // The semi-final 4 lost is played again, so the final waits for it.
    expect(effects.champion).toEqual({ from: ids.T1, to: null });
    expect((await getPublicView(t.db, slug)).championTeamId).toBe(ids.T1);

    const outcome = await recordResult(t.db, id, match.id, { ...corrected, confirmReset: true });
    expect(outcome.effects).toEqual(effects);
    const [latest] = await listChanges(t.db, id);
    expect(latest).toMatchObject({
      kind: "CORRECTION",
      matchId: match.id,
      detail: {
        before: { winnerTeamId: ids.T4 },
        after: { winnerTeamId: ids.T5 },
        resets: outcome.resetMatchIds.length,
        effects,
      },
    });
  });

  it("changes nothing further when the order stays the same", async () => {
    const { id, ids } = await playedCup("SEMIS");
    const match = await between(id, ids.T1!, ids.T8!);
    const home = match.homeTeamId === ids.T1;
    const outcome = await recordResult(t.db, id, match.id, {
      homeScore: home ? 4 : 0,
      awayScore: home ? 0 : 4,
    });
    expect(outcome.effects).toEqual({ tables: [], slots: [], removed: 0, champion: null });
    expect(outcome.changedMatchIds).toEqual([match.id]);
  });

  it("keeps a history of results, corrections, forfeits and cleared results", async () => {
    const { id } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    await recordResult(t.db, id, match.id, { homeScore: 1, awayScore: 0 });
    // Saving the same score again is no change.
    await recordResult(t.db, id, match.id, { homeScore: 1, awayScore: 0 });
    await forfeitMatch(t.db, id, match.id, { teamId: match.homeTeamId! });
    await clearResult(t.db, id, match.id, { expectedVersion: 2 });
    const history = await listChanges(t.db, id);
    expect(history.map((c) => c.kind)).toEqual(["CLEARED", "CORRECTION", "RESULT"]);
    expect(history[0]!.detail).toMatchObject({ before: { decidedBy: "WALKOVER" }, after: null });
    expect(history[2]!.detail).toMatchObject({ before: null, after: { homeScore: 1 } });
    expect(history[2]!.detail.effects).toBeNull();
    expect(new Date(history[0]!.at).getTime()).not.toBeNaN();
  });

  it("writes nothing when it is refused", async () => {
    const { id, ids } = await playedCup("SEMIS");
    const before = await listChanges(t.db, id);
    const match = await between(id, ids.T4!, ids.T5!);
    const home = match.homeTeamId === ids.T5;
    await expect(
      recordResult(t.db, id, match.id, { homeScore: home ? 9 : 0, awayScore: home ? 0 : 9 }),
    ).rejects.toMatchObject({ code: "CONFIRMATION_REQUIRED" });
    expect(await listChanges(t.db, id)).toEqual(before);
  });
});

type Effects = NonNullable<Awaited<ReturnType<typeof listChanges>>[number]["detail"]["effects"]>;

describe("points taken away", () => {
  it("can send another team through, with a reason everybody sees", async () => {
    const { id, slug, ids } = await playedCup("SEMIS");
    const adjustments = [{ points: -6, reason: "Ineligible player", stage: null }];
    await expect(setAdjustments(t.db, id, ids.T1!, { adjustments })).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
    });
    await setAdjustments(t.db, id, ids.T1!, { adjustments, confirmReset: true });
    const view = await getPublicView(t.db, slug);
    expect(view.teams.find((x) => x.id === ids.T1)!.adjustments).toEqual(adjustments);
    const table = view.stages.find((s) => s.groupLabel === "A")!.standings!;
    expect(table.map((r) => [r.teamId, r.points])).toEqual([
      [ids.T4, 6],
      [ids.T1, 3],
      [ids.T5, 3],
      [ids.T8, 0],
    ]);
    expect((await listChanges(t.db, id))[0]).toMatchObject({
      kind: "POINTS",
      teamId: ids.T1,
      detail: { points: -6 },
    });

    await setAdjustments(t.db, id, ids.T1!, { adjustments: [], confirmReset: true });
    const back = (await getPublicView(t.db, slug)).stages.find((s) => s.groupLabel === "A")!;
    expect(back.standings![0]!.teamId).toBe(ids.T1);
  });

  it("needs a league table", async () => {
    const { id } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 2);
    const { T1 } = await teamIds(t.db, id);
    await expect(
      setAdjustments(t.db, id, T1!, { adjustments: [{ points: 1, reason: "x", stage: null }] }),
    ).rejects.toThrow(/league table/);
  });
});

describe("a team that leaves", () => {
  it("can have its results struck out, so the next team goes through", async () => {
    const { id, slug, ids } = await playedCup("GROUPS");
    const outcome = await setWithdrawn(t.db, id, ids.T1!, { withdrawn: true, voidResults: true });
    expect(outcome.effects.slots).toContainEqual(
      expect.objectContaining({ from: ids.T1, to: ids.T4 }),
    );
    const view = await getPublicView(t.db, slug);
    expect(view.teams.find((x) => x.id === ids.T1)).toMatchObject({ voided: true });
    const table = view.stages.find((s) => s.groupLabel === "A")!.standings!;
    expect(table.map((r) => [r.teamId, r.played, r.points])).toEqual([
      [ids.T4, 2, 6],
      [ids.T5, 2, 3],
      [ids.T8, 2, 0],
      [ids.T1, 0, 0],
    ]);

    // Coming back brings the results back too.
    await setWithdrawn(t.db, id, ids.T1!, { withdrawn: false });
    const again = (await getPublicView(t.db, slug)).stages.find((s) => s.groupLabel === "A")!;
    expect(again.standings![0]).toMatchObject({ teamId: ids.T1, points: 9 });
  });

  it("cannot be struck out where there is no table", async () => {
    const { id } = await makeTournament(t.db, { format: "SWISS" }, 4);
    const { T1 } = await teamIds(t.db, id);
    await expect(
      setWithdrawn(t.db, id, T1!, { withdrawn: true, voidResults: true }),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
    expect((await t.db.team.findUnique({ where: { id: T1! } }))!.withdrawn).toBe(false);
  });

  it("plays its missed matches after all when it comes back", async () => {
    const { id } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 4);
    const { T1, T2, T3 } = await teamIds(t.db, id);
    // A walkover because nobody turned up is not the withdrawal's doing.
    const missed = await between(id, T1!, T3!);
    await forfeitMatch(t.db, id, missed.id, { teamId: T1! });
    await setWithdrawn(t.db, id, T1!, { withdrawn: true });
    await setWithdrawn(t.db, id, T2!, { withdrawn: true });
    const open = async () =>
      Object.values(await matchesOf(t.db, id)).filter((m) => m.status === "SCHEDULED").length;
    expect(await open()).toBe(1);

    await setWithdrawn(t.db, id, T1!, { withdrawn: false, reopen: true });
    // Against T2, who is still away, it stays a walkover.
    expect(await open()).toBe(2);
    expect((await between(id, T1!, T3!)).decidedBy).toBe("WALKOVER");
    await setWithdrawn(t.db, id, T2!, { withdrawn: false, reopen: true });
    expect(await open()).toBe(5);
    expect((await between(id, T1!, T2!)).details).toBeNull();
    expect((await listChanges(t.db, id)).map((c) => c.kind).slice(0, 2)).toEqual([
      "REINSTATED",
      "REINSTATED",
    ]);
  });

  it("asks before a knockout result is lost by letting it back in", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 4);
    const { T1, T2, T4 } = await teamIds(t.db, id);
    await setWithdrawn(t.db, id, T1!, { withdrawn: true });
    const semi = await between(id, T2!, (await teamIds(t.db, id)).T3!);
    await recordResult(t.db, id, semi.id, { homeScore: 1, awayScore: 0 });
    const final = await between(id, T2!, T4!);
    await recordResult(t.db, id, final.id, { homeScore: 1, awayScore: 0 });
    expect((await getPublicView(t.db, slug)).tournament.status).toBe("COMPLETED");

    const back = { withdrawn: false, reopen: true };
    await expect(setWithdrawn(t.db, id, T1!, back)).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
    });
    await setWithdrawn(t.db, id, T1!, { ...back, confirmReset: true });
    const view = await getPublicView(t.db, slug);
    expect(view.tournament.status).toBe("IN_PROGRESS");
    expect((await between(id, T1!, T4!)).status).toBe("SCHEDULED");
  });
});
