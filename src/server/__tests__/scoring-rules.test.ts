import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRng } from "@/engine/random";
import type { Innings } from "@/engine/types";
import { designFromTemplate } from "@/lib/design-templates";
import type { TournamentConfigInput } from "@/lib/tournament-config";
import { getPublicView } from "@/server/services/public-view";
import { forfeitMatch, recordResult } from "@/server/services/results";
import { makeTournament, matchesOf, teamIds } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const T20 = {
  pointsForWin: 2,
  pointsForDraw: 1,
  overs: 20,
  walkoverScore: { winner: 1, loser: 0 },
  tiebreakers: ["points", "wins", "netRunRate", "headToHead", "seed"],
} satisfies Partial<TournamentConfigInput>;

/** Overs of a full match, with exceptions. */
const overs = (
  home: [balls: number, allOut?: boolean],
  away: [balls: number, allOut?: boolean],
  more: Partial<Innings> = {},
): Innings => ({
  quota: 120,
  home: { balls: home[0], allOut: home[1] ?? false },
  away: { balls: away[0], allOut: away[1] ?? false },
  ...more,
});

describe("a cricket season", () => {
  it("has the net run rates a scorer would work out, through the play-offs", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      { ...T20, format: "CUSTOM", custom: designFromTemplate("page-playoffs", 8) },
      8,
    );
    const random = createRng(2026);
    const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
    // Kept by hand, per team: runs and overs for and against, as ICC clause 16.10.7 has it.
    const book = new Map<
      string,
      { runs: number; balls: number; against: number; bowled: number }
    >();
    const note = (team: string, runs: number, balls: number, against: number, bowled: number) => {
      const b = book.get(team) ?? { runs: 0, balls: 0, against: 0, bowled: 0 };
      b.runs += runs;
      b.balls += balls;
      b.against += against;
      b.bowled += bowled;
      book.set(team, b);
    };

    for (let i = 0; ; i++) {
      const open = Object.values(await matchesOf(t.db, id)).find((m) => m.status === "SCHEDULED");
      if (!open) break;
      const [home, away] = [open.homeTeamId as string, open.awayTeamId as string];
      const league = open.stageId.endsWith("s1");
      if (!league) {
        await recordResult(t.db, id, open.id, { homeScore: int(120, 200), awayScore: 119 });
      } else if (i === 5) {
        await forfeitMatch(t.db, id, open.id, { teamId: away });
        note(away, 0, 120, 0, 0);
      } else if (i === 9) {
        await recordResult(t.db, id, open.id, { decidedBy: "NO_RESULT" });
      } else {
        // The home side bats first.
        const first = int(110, 210);
        const firstOut = random() < 0.3;
        const firstBalls = firstOut ? int(90, 119) : 120;
        const chased = random() < 0.5;
        const second = chased ? first + int(1, 4) : first - int(0, 40);
        const secondOut = !chased && random() < 0.5;
        const secondBalls = chased || secondOut ? int(80, 119) : 120;
        await recordResult(t.db, id, open.id, {
          homeScore: first,
          awayScore: second,
          innings: overs([firstBalls, firstOut], [secondBalls, secondOut]),
        });
        const [x, y] = [firstOut ? 120 : firstBalls, secondOut ? 120 : secondBalls];
        note(home, first, x, second, y);
        note(away, second, y, first, x);
      }
    }

    const view = await getPublicView(t.db, slug);
    expect(view.tournament.status).toBe("COMPLETED");
    expect(view.championTeamId).not.toBeNull();
    const table = view.stages[0]!.standings!;
    for (const row of table) {
      const b = book.get(row.teamId)!;
      expect(row.netRunRate).toBeCloseTo((b.runs / b.balls - b.against / b.bowled) * 6, 6);
    }
    for (const [i, row] of table.entries()) {
      const next = table[i + 1];
      if (!next) break;
      const key = (r: typeof row) => [r.points, r.won, r.netRunRate as number];
      const [a, b] = [key(row), key(next)];
      const at = a.findIndex((v, k) => v !== b[k]);
      expect(at === -1 || a[at]! > b[at]!).toBe(true);
    }
  });

  it("decides by the revised target, not by the runs", async () => {
    const { id, slug } = await makeTournament(t.db, { ...T20, format: "ROUND_ROBIN" }, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    const target = { chasing: "away" as const, runs: 151, balls: 84 };
    const save = (awayScore: number) =>
      recordResult(t.db, id, match.id, {
        homeScore: 200,
        awayScore,
        innings: overs([120], [awayScore >= 151 ? 80 : 84], { target }),
      });
    const decided = async () => {
      const { decidedBy, winnerTeamId } = (await getPublicView(t.db, slug)).stages[0]!.matches[0]!;
      return [decidedBy, winnerTeamId];
    };
    await save(152);
    expect(await decided()).toEqual(["REVISED_TARGET", match.awayTeamId]);
    await save(150);
    expect(await decided()).toEqual(["REVISED_TARGET", null]);
    await save(149);
    expect(await decided()).toEqual(["REVISED_TARGET", match.homeTeamId]);
  });

  it("settles a tie with a super over", async () => {
    const { id, slug } = await makeTournament(t.db, { ...T20, format: "ROUND_ROBIN" }, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    await recordResult(t.db, id, match.id, {
      homeScore: 150,
      awayScore: 150,
      decidedBy: "PENALTIES",
      winnerTeamId: match.awayTeamId!,
      innings: overs([120], [120]),
    });
    const [first] = (await getPublicView(t.db, slug)).stages[0]!.standings!;
    expect(first).toMatchObject({ teamId: match.awayTeamId, points: 2, netRunRate: 0 });
  });

  it("explains what is wrong with a score sheet", async () => {
    const { id } = await makeTournament(t.db, { ...T20, format: "ROUND_ROBIN" }, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    const save = (more: object) =>
      recordResult(t.db, id, match.id, { homeScore: 150, awayScore: 151, ...more });
    await expect(save({})).rejects.toThrow(/Enter the overs each side batted/);
    await expect(save({ innings: overs([120], [100], { quota: 126 }) })).rejects.toThrow(
      /at most 20 overs/,
    );
    await expect(save({ innings: overs([100], [100]) })).rejects.toThrow(/all out/);
    await expect(
      recordResult(t.db, id, match.id, { decidedBy: "NO_RESULT", innings: overs([60], [0]) }),
    ).rejects.toThrow(/no overs/);
    await expect(
      save({
        innings: overs([60], [60], { quota: 60, target: { chasing: "away", runs: 9, balls: 61 } }),
      }),
    ).rejects.toThrow(/revised overs/);
    await expect(
      recordResult(t.db, id, match.id, { decidedBy: "NO_RESULT", homeScore: 1, awayScore: 0 }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("asks for overs only where a table needs them", async () => {
    const { id } = await makeTournament(t.db, { ...T20, format: "SINGLE_ELIM" }, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    await expect(recordResult(t.db, id, match.id, { decidedBy: "NO_RESULT" })).rejects.toThrow(
      /needs a winner/,
    );
    await recordResult(t.db, id, match.id, { homeScore: 150, awayScore: 151 });
    const football = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    const other = Object.values(await matchesOf(t.db, football.id))[0]!;
    await expect(
      recordResult(t.db, football.id, other.id, {
        homeScore: 1,
        awayScore: 0,
        innings: overs([120], [120]),
      }),
    ).rejects.toThrow(/not played in overs/);
  });
});

describe("a rugby season", () => {
  const RUGBY = {
    format: "ROUND_ROBIN",
    pointsForWin: 4,
    pointsForDraw: 2,
    bonus: { manual: 1, lossWithin: { margin: 7, points: 1 } },
  } as const;

  it("adds bonus points won and deserved", async () => {
    const { id, slug } = await makeTournament(t.db, RUGBY, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    await recordResult(t.db, id, match.id, {
      homeScore: 31,
      awayScore: 26,
      bonus: { home: 1, away: 1 },
    });
    const view = await getPublicView(t.db, slug);
    expect(view.stages[0]!.standings!.map((r) => [r.points, r.bonus])).toEqual([
      [5, 1],
      [2, 2],
    ]);
    expect(view.stages[0]!.matches[0]!.details).toEqual({ bonus: { home: 1, away: 1 } });
  });

  it("refuses more than the rules allow", async () => {
    const { id } = await makeTournament(t.db, RUGBY, 2);
    const match = Object.values(await matchesOf(t.db, id))[0]!;
    await expect(
      recordResult(t.db, id, match.id, {
        homeScore: 31,
        awayScore: 26,
        bonus: { home: 2, away: 0 },
      }),
    ).rejects.toThrow(/at most 1 bonus points/);
    const cup = await makeTournament(t.db, { ...RUGBY, format: "SINGLE_ELIM" }, 2);
    const final = Object.values(await matchesOf(t.db, cup.id))[0]!;
    await expect(
      recordResult(t.db, cup.id, final.id, {
        homeScore: 31,
        awayScore: 26,
        bonus: { home: 1, away: 0 },
      }),
    ).rejects.toThrow(/only count in a league table/);
  });
});

describe("Swiss endings", () => {
  const score = { homeScore: 2, awayScore: 0 };

  it("plays until every team has three wins or three losses, also after a correction", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      {
        format: "SWISS",
        allowDraws: false,
        swissEnding: { type: "RECORD", wins: 3, losses: 3 },
      },
      16,
    );
    const playOut = async () => {
      for (;;) {
        const open = Object.values(await matchesOf(t.db, id)).find((m) => m.status === "SCHEDULED");
        if (!open) return;
        await recordResult(t.db, id, open.id, score);
      }
    };
    await playOut();
    const records = async () =>
      (await getPublicView(t.db, slug)).stages[0]!.standings!.map((r) => `${r.won}-${r.lost}`);
    const split = (all: string[]) => [
      all.filter((r) => /^3-[0-2]$/.test(r)).length,
      all.filter((r) => /^[0-2]-3$/.test(r)).length,
    ];
    expect(split(await records())).toEqual([8, 8]);
    expect((await records()).slice(0, 2)).toEqual(["3-0", "3-0"]);

    const { T1 } = await teamIds(t.db, id);
    const all = Object.values(await matchesOf(t.db, id));
    const third = all.find((m) => m.round === 3 && [m.homeTeamId, m.awayTeamId].includes(T1!))!;
    const flipped =
      third.winnerTeamId === third.homeTeamId
        ? { homeScore: 0, awayScore: 2 }
        : { homeScore: 2, awayScore: 0 };
    // Every later round is paired again, so what was played in them is lost.
    const lost = all.filter((m) => m.round > 3).map((m) => expect.objectContaining({ id: m.id }));
    await expect(recordResult(t.db, id, third.id, flipped)).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
      details: { invalidated: expect.arrayContaining(lost) },
    });
    await recordResult(t.db, id, third.id, { ...flipped, confirmReset: true });
    await playOut();
    expect(split(await records())).toEqual([8, 8]);
    expect((await getPublicView(t.db, slug)).tournament.status).toBe("COMPLETED");
  });

  it("needs a winner in every match", async () => {
    await expect(
      makeTournament(
        t.db,
        { format: "SWISS", swissEnding: { type: "RECORD", wins: 3, losses: 3 } },
        8,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("is over once nobody can catch the leader", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      { format: "SWISS", swissRounds: 5, swissEnding: { type: "CLEAR_LEADER" } },
      6,
    );
    const { T1 } = await teamIds(t.db, id);
    for (;;) {
      const open = Object.values(await matchesOf(t.db, id)).find((m) => m.status === "SCHEDULED");
      if (!open) break;
      await recordResult(t.db, id, open.id, {
        homeScore: open.homeTeamId === T1 ? 2 : 1,
        awayScore: open.awayTeamId === T1 ? 2 : 1,
      });
    }
    const view = await getPublicView(t.db, slug);
    expect(view.championTeamId).toBe(T1);
    expect(Math.max(...view.stages[0]!.matches.map((m) => m.round))).toBeLessThan(5);
  });
});
