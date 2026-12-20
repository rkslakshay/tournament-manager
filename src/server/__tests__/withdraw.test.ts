import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { designFromTemplate } from "@/lib/design-templates";
import { loadAggregate } from "@/server/repositories/tournament-repository";
import { getPublicView } from "@/server/services/public-view";
import { clearResult, recordResult, setWithdrawn } from "@/server/services/results";
import { createTestDb, type TestDb } from "./test-db";
import { makeTournament, matchesOf, teamIds } from "./fixtures";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

/** Home wins every open match until the tournament is over. Returns how often `team` played. */
async function playOut(id: string, team: string): Promise<number> {
  let played = 0;
  for (let i = 0; i < 200; i++) {
    const { stages } = await loadAggregate(t.db, id);
    const open = stages.flatMap((s) => s.matches).find((m) => m.status === "SCHEDULED");
    if (!open) return played;
    if (open.homeTeamId === team || open.awayTeamId === team) played += 1;
    // The second stage of the custom format below is played as best of three.
    const score = open.stageId.endsWith("s2")
      ? {
          games: [
            { home: 2, away: 1 },
            { home: 2, away: 1 },
          ],
        }
      : { homeScore: 2, awayScore: 1 };
    await recordResult(t.db, id, open.id, score);
  }
  throw new Error("The tournament never ends");
}

describe("setWithdrawn", () => {
  it("keeps the results of a league team and gives its opponents the rest", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 4);
    const { T1 } = await teamIds(t.db, id);
    const first = Object.values(await matchesOf(t.db, id)).find((m) => m.homeTeamId === T1)!;
    await recordResult(t.db, id, first.id, { homeScore: 5, awayScore: 0 });

    const outcome = await setWithdrawn(t.db, id, T1!, { withdrawn: true });
    expect(outcome.changedMatchIds).toHaveLength(2);
    const view = await getPublicView(t.db, slug);
    expect(view.teams.find((x) => x.id === T1)?.withdrawn).toBe(true);
    expect(view.stages[0]!.standings!.find((r) => r.teamId === T1)).toMatchObject({
      played: 3,
      won: 1,
      lost: 2,
      points: 3,
    });
    const own = view.stages[0]!.matches.filter((m) => [m.homeTeamId, m.awayTeamId].includes(T1!));
    expect(own.map((m) => m.decidedBy).sort()).toEqual(["REGULAR", "WALKOVER", "WALKOVER"]);
  });

  it.each([
    ["single elimination", { format: "SINGLE_ELIM" }, 8],
    ["double elimination", { format: "DOUBLE_ELIM" }, 8],
    ["groups and knockout", { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2 }, 9],
    ["Swiss", { format: "SWISS", swissRounds: 4 }, 7],
    ["a custom format", { format: "CUSTOM", custom: designFromTemplate("swiss-knockout", 9) }, 9],
  ] as const)("never waits for the team again: %s", async (_name, config, teams) => {
    const { id, slug } = await makeTournament(t.db, config, teams);
    const { T2 } = await teamIds(t.db, id);
    await setWithdrawn(t.db, id, T2!, { withdrawn: true });
    expect(await playOut(id, T2!)).toBe(0);
    const view = await getPublicView(t.db, slug);
    expect(view.tournament.status).toBe("COMPLETED");
    expect(view.championTeamId).not.toBeNull();
    expect(view.championTeamId).not.toBe(T2);
    const own = view.stages.flatMap((s) => s.matches).filter((m) => m.winnerTeamId === T2);
    // Only a bye can still be won.
    expect(own.every((m) => m.homeScore === null)).toBe(true);
  });

  it("goes on when two teams that left meet, and when everybody else is done", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 4);
    const { T1, T4 } = await teamIds(t.db, id);
    await setWithdrawn(t.db, id, T1!, { withdrawn: true });
    await setWithdrawn(t.db, id, T4!, { withdrawn: true });
    expect((await matchesOf(t.db, id))["r2m1"]).toMatchObject({ homeTeamId: T4 });
    await recordResult(t.db, id, `${id}-r1m2`, { homeScore: 1, awayScore: 0 });
    const view = await getPublicView(t.db, slug);
    expect(view.tournament.status).toBe("COMPLETED");
    expect(view.championTeamId).toBe((await teamIds(t.db, id)).T2);
  });

  it("lets a team back in, after which a walkover can be cleared and played", async () => {
    const { id } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3);
    const { T1 } = await teamIds(t.db, id);
    await setWithdrawn(t.db, id, T1!, { withdrawn: true });
    const lost = Object.values(await matchesOf(t.db, id)).find((m) => m.decidedBy === "WALKOVER")!;
    const clear = () => clearResult(t.db, id, lost.id, { expectedVersion: lost.version });
    await expect(clear()).rejects.toMatchObject({
      code: "INVALID_STATE",
      message: expect.stringContaining("T1 has withdrawn"),
    });
    await setWithdrawn(t.db, id, T1!, { withdrawn: false });
    await clear();
    const open = Object.values(await matchesOf(t.db, id)).filter((m) => m.status === "SCHEDULED");
    expect(open).toHaveLength(2);
  });

  it("is refused for unknown teams and before the start", async () => {
    const running = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3);
    const waiting = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3, { start: false });
    const { T1 } = await teamIds(t.db, waiting.id);
    await expect(setWithdrawn(t.db, running.id, T1!, { withdrawn: true })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(setWithdrawn(t.db, waiting.id, T1!, { withdrawn: true })).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
  });
});
