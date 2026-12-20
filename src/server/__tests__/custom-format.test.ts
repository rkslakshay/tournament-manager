import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Design, StageSpec } from "@/engine/design";
import { newStage } from "@/lib/design-schema";
import { DESIGN_TEMPLATES, designFromTemplate } from "@/lib/design-templates";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import type { TournamentConfigInput } from "@/lib/tournament-config";
import { indexMatches, slotText } from "@/lib/view-model";
import { getPublicView } from "@/server/services/public-view";
import { clearResult, forfeitMatch, recordResult } from "@/server/services/results";
import { scheduleTournament } from "@/server/services/schedule";
import { startTournament } from "@/server/services/start-tournament";
import { setMatchStatus } from "@/server/services/match-status";
import { addTeams } from "@/server/services/teams";
import { changeFormat } from "@/server/services/tournaments";
import { makeTournament } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const custom = (design: Design, more: Partial<TournamentConfigInput> = {}) =>
  ({ format: "CUSTOM", custom: design, ...more }) as TournamentConfigInput;
const cup = (fields: Partial<StageSpec> = {}): Design => ({
  drawSeed: 1,
  stages: [
    newStage("s1", {
      name: "Cup",
      kind: "KNOCKOUT",
      entries: [{ from: "SEEDS", first: 1, last: null }],
      ...fields,
    }),
  ],
});
const open = (view: PublicView) =>
  view.stages.flatMap((s) => s.matches).find((m) => m.status === "SCHEDULED");
const stageMatches = (view: PublicView, spec: string) =>
  view.stages.filter((s) => s.specId === spec).flatMap((s) => s.matches);

/** The better seed wins every match, whatever rule it is played under. */
async function playMatch(id: string, view: PublicView, m: PublicMatch) {
  const seed = (teamId: string | null) => view.teams.find((x) => x.id === teamId)?.seed ?? 999;
  const homeWins = seed(m.homeTeamId) < seed(m.awayTeamId);
  const game = homeWins ? { home: 2, away: 0 } : { home: 0, away: 2 };
  const needed =
    m.rule.type === "BEST_OF" ? Math.ceil(m.rule.games / 2) : m.rule.type === "TWO_LEGS" ? 2 : 0;
  await recordResult(
    t.db,
    id,
    m.id,
    needed > 0
      ? { games: Array.from({ length: needed }, () => game) }
      : { homeScore: game.home, awayScore: game.away },
  );
}

async function playOut(id: string, slug: string): Promise<PublicView> {
  for (;;) {
    const view = await getPublicView(t.db, slug);
    const match = open(view);
    if (!match) return view;
    await playMatch(id, view, match);
  }
}

describe("custom formats", () => {
  it("plays every template through the database to a champion", async () => {
    for (const template of DESIGN_TEMPLATES) {
      const n = template.minTeams;
      const { id, slug } = await makeTournament(
        t.db,
        {
          ...custom(designFromTemplate(template.id, n)),
          allowDraws: template.id !== "swiss-record",
        },
        n,
      );
      const view = await playOut(id, slug);
      expect(view.tournament.status, template.id).toBe("COMPLETED");
      const winners =
        template.id === "divisions"
          ? view.groupWinners.map((w) => w.teamId)
          : [view.championTeamId];
      const names = winners.map((id) => view.teams.find((x) => x.id === id)?.name);
      expect(names, template.id).toEqual(template.id === "divisions" ? ["T1", "T4"] : ["T1"]);
    }
  }, 120_000);

  it("names where the teams of later stages come from", async () => {
    const { slug } = await makeTournament(
      t.db,
      custom(designFromTemplate("groups-best-thirds", 12)),
      12,
    );
    const view = await getPublicView(t.db, slug);
    const index = indexMatches(view);
    const slots = stageMatches(view, "s2")
      .filter((m) => m.round === 1)
      .flatMap((m) => [slotText(view, index, m, "home"), slotText(view, index, m, "away")]);
    expect(slots).toContain("Group stage group A 1st");
    expect(slots).toContain("Best 3rd place no. 1");
  });

  it("refuses to start when the design does not fit the teams, and says why", async () => {
    const { id } = await makeTournament(t.db, custom(designFromTemplate("league-semis", 8)), 3, {
      start: false,
    });
    await expect(startTournament(t.db, id)).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Play-offs: Place 4 of League is chosen, but it has 3 teams",
    });
  });

  it("stores the seed of the draw, so it can be checked afterwards", async () => {
    const { slug } = await makeTournament(t.db, custom(cup({ draw: "RANDOM" })), 8);
    const { tournament } = await getPublicView(t.db, slug);
    expect(tournament.rules.custom?.drawSeed).not.toBe(1);
  });

  it("keeps teams of one region apart in the draw", async () => {
    const design = cup({ draw: "RANDOM", maxPerRegion: 1 });
    const { id, slug } = await makeTournament(t.db, custom(design), 0, { start: false });
    await addTeams(
      t.db,
      id,
      ["a", "b", "c", "d", "e", "f"].map((name, i) => ({
        name,
        region: i < 3 ? "North" : "South",
        rating: 1000 + i,
      })),
    );
    await startTournament(t.db, id);
    const view = await getPublicView(t.db, slug);
    expect(view.teams[0]).toMatchObject({ region: "North", rating: 1000 });
    const region = new Map(view.teams.map((x) => [x.id, x.region]));
    for (const m of stageMatches(view, "s1").filter((x) => x.homeTeamId && x.awayTeamId)) {
      expect(region.get(m.homeTeamId as string)).not.toBe(region.get(m.awayTeamId as string));
    }
  });
});

describe("matches over several games", () => {
  it("stays live until a series is decided, then lets the winner advance", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      custom(cup({ tie: { type: "BEST_OF", games: 3 } })),
      4,
    );
    const semi = open(await getPublicView(t.db, slug)) as PublicMatch;
    expect(semi.rule).toEqual({ type: "BEST_OF", games: 3 });

    await recordResult(t.db, id, semi.id, { games: [{ home: 21, away: 19 }] });
    let view = await getPublicView(t.db, slug);
    expect(stageMatches(view, "s1").find((m) => m.id === semi.id)).toMatchObject({
      status: "LIVE",
      homeScore: null,
      games: [{ home: 21, away: 19 }],
    });
    await expect(setMatchStatus(t.db, id, semi.id, { status: "SCHEDULED" })).rejects.toMatchObject({
      code: "INVALID_STATE",
    });

    const games = [
      { home: 21, away: 19 },
      { home: 15, away: 21 },
      { home: 21, away: 12 },
    ];
    await recordResult(t.db, id, semi.id, { games });
    view = await getPublicView(t.db, slug);
    expect(stageMatches(view, "s1").find((m) => m.id === semi.id)).toMatchObject({
      status: "FINISHED",
      homeScore: 2,
      awayScore: 1,
      games,
    });
    const final = stageMatches(view, "s1").find((m) => m.round === 2);
    expect([final?.homeTeamId, final?.awayTeamId]).toContain(semi.homeTeamId);

    // Taking the deciding game back takes the winner out of the final again.
    const { version } = await t.db.match.findUniqueOrThrow({ where: { id: semi.id } });
    await clearResult(t.db, id, semi.id, { expectedVersion: version });
    view = await getPublicView(t.db, slug);
    expect(stageMatches(view, "s1").find((m) => m.id === semi.id)).toMatchObject({
      status: "SCHEDULED",
      games: null,
    });
    expect(stageMatches(view, "s1").find((m) => m.round === 2)?.status).toBe("PENDING");
  });

  it("settles two legs on away goals or penalties", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      custom(cup({ tie: { type: "TWO_LEGS", awayGoals: true } })),
      2,
    );
    const [match] = stageMatches(await getPublicView(t.db, slug), "s1");
    const level = [
      { home: 1, away: 1 },
      { home: 1, away: 1 },
    ];
    await expect(recordResult(t.db, id, match!.id, { games: level })).rejects.toMatchObject({
      code: "VALIDATION",
      message: /shootout/,
    });
    await recordResult(t.db, id, match!.id, {
      games: level,
      decidedBy: "PENALTIES",
      winnerTeamId: match!.awayTeamId as string,
    });
    expect((await getPublicView(t.db, slug)).championTeamId).toBe(match!.awayTeamId);
    await recordResult(t.db, id, match!.id, {
      games: [
        { home: 2, away: 2 },
        { home: 1, away: 1 },
      ],
    });
    const view = await getPublicView(t.db, slug);
    expect(stageMatches(view, "s1")[0]).toMatchObject({
      decidedBy: "AWAY_GOALS",
      winnerTeamId: match!.homeTeamId,
    });
  });

  it("gives a walkover the whole series", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      custom(cup({ tie: { type: "BEST_OF", games: 7 } })),
      2,
    );
    const [match] = stageMatches(await getPublicView(t.db, slug), "s1");
    await forfeitMatch(t.db, id, match!.id, { teamId: match!.homeTeamId as string });
    expect(stageMatches(await getPublicView(t.db, slug), "s1")[0]).toMatchObject({
      homeScore: 0,
      awayScore: 4,
      decidedBy: "WALKOVER",
    });
  });

  it("accepts games only where the format has them, and scores only where it does not", async () => {
    const series = await makeTournament(
      t.db,
      custom(cup({ tie: { type: "BEST_OF", games: 3 } })),
      2,
    );
    const single = await makeTournament(t.db, custom(cup()), 2);
    const first = async (slug: string) =>
      stageMatches(await getPublicView(t.db, slug), "s1")[0]!.id;
    await expect(
      recordResult(t.db, series.id, await first(series.slug), { homeScore: 1, awayScore: 0 }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(
      recordResult(t.db, single.id, await first(single.slug), { games: [{ home: 1, away: 0 }] }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(recordResult(t.db, single.id, await first(single.slug), {})).rejects.toMatchObject(
      { code: "VALIDATION" },
    );
  });
});

describe("leagues without draws", () => {
  it("wants a winner and splits the points after overtime", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      { format: "ROUND_ROBIN", allowDraws: false, pointsForNarrowWin: 2, pointsForNarrowLoss: 1 },
      2,
    );
    const match = open(await getPublicView(t.db, slug)) as PublicMatch;
    const score = { homeScore: 2, awayScore: 2 };
    await expect(recordResult(t.db, id, match.id, score)).rejects.toMatchObject({
      code: "VALIDATION",
    });
    await recordResult(t.db, id, match.id, {
      ...score,
      decidedBy: "PENALTIES",
      winnerTeamId: match.awayTeamId as string,
    });
    const view = await getPublicView(t.db, slug);
    expect(view.stages[0]?.standings?.map((r) => [r.teamId, r.won, r.points])).toEqual([
      [match.awayTeamId, 1, 2],
      [match.homeTeamId, 0, 1],
    ]);
  });
});

describe("editing earlier stages", () => {
  it("asks before resetting results of every later stage", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      custom(designFromTemplate("swiss-knockout", 8)),
      8,
    );
    const done = await playOut(id, slug);
    expect(done.tournament.status).toBe("COMPLETED");
    const last = stageMatches(done, "s1").filter((m) => m.round === 3);
    // Turn the last Swiss round around, so other teams qualify.
    let asked = false;
    for (const m of last) {
      const turned = { homeScore: m.awayScore as number, awayScore: m.homeScore as number };
      try {
        await recordResult(t.db, id, m.id, turned);
      } catch (error) {
        expect(error).toMatchObject({ code: "CONFIRMATION_REQUIRED" });
        asked = true;
        await recordResult(t.db, id, m.id, { ...turned, confirmReset: true });
      }
    }
    expect(asked).toBe(true);
    expect((await playOut(id, slug)).tournament.status).toBe("COMPLETED");
  });

  it("replaces the matches of a Swiss stage when other teams reach it", async () => {
    const design: Design = {
      drawSeed: 1,
      stages: [
        newStage("s1", {
          name: "Qualifying",
          kind: "KNOCKOUT",
          survivors: 4,
          entries: [{ from: "SEEDS", first: 1, last: null }],
        }),
        newStage("s2", {
          name: "Swiss",
          kind: "SWISS",
          rounds: 2,
          entries: [{ from: "PLACES", stage: "s1", first: 1, last: 4 }],
        }),
      ],
    };
    const { id, slug } = await makeTournament(t.db, custom(design), 8);
    const done = await playOut(id, slug);
    const before = stageMatches(done, "s2");
    expect(before).toHaveLength(4);
    const qualifier = stageMatches(done, "s1")[0]!;
    const outcome = await recordResult(t.db, id, qualifier.id, {
      homeScore: qualifier.awayScore as number,
      awayScore: qualifier.homeScore as number,
      confirmReset: true,
    });
    expect(outcome.status).toBe("IN_PROGRESS");
    expect(outcome.resetMatchIds).toHaveLength(4);
    const after = stageMatches(await getPublicView(t.db, slug), "s2");
    expect(after).toHaveLength(2);
    expect(after.every((m) => m.homeScore === null)).toBe(true);
  });
});

describe("scheduling custom formats", () => {
  it("waits for Swiss rounds that are not paired yet", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      custom(designFromTemplate("swiss-knockout", 8)),
      8,
    );
    const outcome = await scheduleTournament(t.db, id, {
      venues: ["Hall"],
      startTime: "2027-01-01T09:00:00Z",
      slotMinutes: 30,
      minRestSlots: 0,
    });
    expect(outcome.scheduled).toBe(4);
    expect(outcome.unscheduled).toHaveLength(3);
    expect(stageMatches(await getPublicView(t.db, slug), "s2")[0]?.scheduledAt).toBeNull();
  });

  it("puts each stage after the ones it depends on", async () => {
    const { id, slug } = await makeTournament(
      t.db,
      custom(designFromTemplate("groups-best-thirds", 12)),
      12,
    );
    await scheduleTournament(t.db, id, {
      venues: ["A", "B", "C"],
      startTime: "2027-01-01T09:00:00Z",
      slotMinutes: 30,
      minRestSlots: 0,
    });
    const view = await getPublicView(t.db, slug);
    const times = (spec: string) =>
      stageMatches(view, spec)
        .flatMap((m) => (m.scheduledAt ? [m.scheduledAt] : []))
        .sort();
    expect(times("s2")[0]! > times("s1").at(-1)!).toBe(true);
  });
});

describe("rules of ordinary formats", () => {
  it("can play every match as a best-of, and two legs in knockout rounds only", async () => {
    const series = await makeTournament(
      t.db,
      {
        format: "ROUND_ROBIN",
        matchRule: { type: "BEST_OF", games: 5 },
        pointsForNarrowWin: 2,
        pointsForNarrowLoss: 1,
      },
      2,
    );
    const match = open(await getPublicView(t.db, series.slug)) as PublicMatch;
    const won = { home: 25, away: 20 };
    const lost = { home: 20, away: 25 };
    await recordResult(t.db, series.id, match.id, { games: [won, lost, won, lost, won] });
    const view = await getPublicView(t.db, series.slug);
    expect(view.stages[0]?.standings?.map((r) => r.points)).toEqual([2, 1]);

    const { slug } = await makeTournament(
      t.db,
      {
        format: "GROUP_KNOCKOUT",
        groups: 2,
        advancePerGroup: 1,
        matchRule: { type: "TWO_LEGS", awayGoals: false },
      },
      4,
    );
    const rules = (await getPublicView(t.db, slug)).stages.map((s) => s.matches[0]?.rule.type);
    expect(rules).toEqual(["SINGLE", "SINGLE", "TWO_LEGS"]);
  });

  it("can change before the start, not after", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 4, { start: false });
    await changeFormat(t.db, id, { format: "SINGLE_ELIM" });
    expect((await getPublicView(t.db, slug)).tournament.format).toBe("SINGLE_ELIM");
    await expect(
      changeFormat(t.db, id, { format: "CUSTOM" } as TournamentConfigInput),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await startTournament(t.db, id);
    await expect(changeFormat(t.db, id, { format: "SWISS" })).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
  });
});
