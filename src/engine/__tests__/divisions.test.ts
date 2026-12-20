import { describe, expect, it } from "vitest";
import { newStage } from "@/lib/design-schema";
import { checkDesign, groupTitle, type Design, type StageSpec } from "../design";
import {
  overallTable,
  planDesign,
  settleDesign,
  stageTable,
  type PlayContext,
  type PlayedStage,
} from "../design-play";
import { DEFAULT_STANDINGS_CONFIG, type Match } from "../types";
import { seededTeams, seedOf } from "./helpers";

const league = (fields: Partial<StageSpec>) =>
  newStage("s1", {
    name: "League",
    kind: "LEAGUE",
    entries: [{ from: "SEEDS", first: 1, last: null }],
    groups: 2,
    ...fields,
  });
const problems = (stages: StageSpec[], n: number) =>
  checkDesign({ stages, drawSeed: 1 }, n).problems.map((p) => p.message);

/** The better seed always wins 1-0, or `decide` says. */
function playAll(
  ctx: PlayContext,
  decide = (m: Match) => seedOf(m.homeTeamId) < seedOf(m.awayTeamId),
) {
  let stages = planDesign(ctx, "x-");
  for (;;) {
    const open = stages.flatMap((s) => s.matches).find((m) => m.status === "SCHEDULED");
    if (!open) return { stages, complete: settleDesign(ctx, stages).complete };
    const home = decide(open);
    const result: Match = {
      ...open,
      status: "FINISHED",
      homeScore: home ? 1 : 0,
      awayScore: home ? 0 : 1,
      winnerTeamId: home ? open.homeTeamId : open.awayTeamId,
    };
    const { matches } = settleDesign(
      ctx,
      stages.map((s) => ({ ...s, matches: s.matches.map((m) => (m.id === open.id ? result : m)) })),
    );
    stages = stages.map((s) => ({ ...s, matches: matches.filter((m) => m.stageId === s.id) }));
  }
}
const context = (stages: StageSpec[], n: number): PlayContext => ({
  design: { stages, drawSeed: 1 } satisfies Design,
  teams: seededTeams(n),
  standings: DEFAULT_STANDINGS_CONFIG,
});
const table = (ctx: PlayContext, stages: PlayedStage[], index: number) =>
  stageTable(ctx.design.stages[0] as StageSpec, stages[index] as PlayedStage, ctx, stages)?.map(
    (r) => [r.teamId, r.played],
  );

describe("divisions", () => {
  it("puts the strongest teams together, with a winner for each division", () => {
    const stage = league({ draw: "BLOCKS", separateWinners: true });
    expect(problems([stage], 9)).toEqual([]);
    const ctx = context([stage], 9);
    const { stages, complete } = playAll(ctx);
    expect(complete).toBe(true);
    expect(table(ctx, stages, 0)?.map(([id]) => id)).toEqual(["s1", "s2", "s3", "s4", "s5"]);
    expect(table(ctx, stages, 1)?.map(([id]) => id)).toEqual(["s6", "s7", "s8", "s9"]);
  });

  it("still asks for one champion unless every group is to have its own", () => {
    expect(problems([league({})], 8)).toEqual([expect.stringMatching(/a winner for each group/)]);
  });

  it("uses its own names, and letters for the others", () => {
    const names = { groupNames: ["North", ""] };
    expect(["A", "B", "C"].map((l) => groupTitle(names, l))).toEqual([
      "North",
      "Group B",
      "Group C",
    ]);
    expect(groupTitle({ groupNames: Array(27).fill("x").fill("Last", 26) }, "AA")).toBe("Last");
    expect(
      problems([league({ separateWinners: true, groupNames: ["North", "north"] })], 8),
    ).toEqual(["Two groups have the same name"]);
  });
});

describe("matches between groups", () => {
  const stage = league({ crossLegs: 1, separateWinners: true });

  it("are played once by every pair and count in both tables", () => {
    const ctx = context([stage], 7);
    const { stages } = playAll(ctx);
    expect(stages.map((s) => [s.groupLabel, s.matches.length])).toEqual([
      ["A", 3],
      ["B", 6],
      [null, 12],
    ]);
    expect(checkDesign(ctx.design, 7).stages[0]?.matches).toBe(21);
    expect(table(ctx, stages, 0)).toEqual([
      ["s1", 6],
      ["s4", 6],
      ["s5", 6],
    ]);
    expect(table(ctx, stages, 2)).toBeUndefined();
    const rounds = (stages[2] as PlayedStage).matches.map((m) => m.round);
    expect([...new Set(rounds)]).toEqual([...new Set(rounds)].map((_, i) => i + 1));
  });

  it("decide no group before they are all over", () => {
    const final = newStage("s2", {
      name: "Final",
      kind: "KNOCKOUT",
      entries: [{ from: "PLACES", stage: "s1", first: 1, last: 1 }],
    });
    const ctx = context([league({ crossLegs: 1 }), final], 6);
    const { stages } = playAll(ctx);
    const withoutCross = stages.map((s) =>
      s.specId === "s1" && s.groupLabel === null
        ? {
            ...s,
            matches: s.matches.map((m, i) =>
              i === 0
                ? {
                    ...m,
                    status: "SCHEDULED" as const,
                    homeScore: null,
                    awayScore: null,
                    winnerTeamId: null,
                  }
                : m,
            ),
          }
        : s,
    );
    const settled = settleDesign(ctx, withoutCross);
    const last = settled.matches.filter((m) => m.stageId === "x-s2");
    expect(last).toEqual([expect.objectContaining({ homeTeamId: null, awayTeamId: null })]);
    expect(settled.invalidated).toEqual([last[0]?.id]);
  });
});

describe("one table of all groups", () => {
  it("ranks teams that never met, with wild cards taken from it", () => {
    const conferences = league({ overallTable: true, groups: 2 });
    const playoffs = newStage("s2", {
      name: "Play-offs",
      kind: "KNOCKOUT",
      entries: [
        { from: "PLACES", stage: "s1", first: 1, last: 1 },
        { from: "BEST", stage: "s1", place: 2, count: 2, orLower: true },
      ],
    });
    expect(problems([conferences, playoffs], 8)).toEqual([]);
    const ctx = context([conferences, playoffs], 8);
    const { stages } = playAll(ctx);
    const overall = overallTable(conferences, ctx, stages);
    expect(overall.map((r) => r.teamId).slice(0, 4)).toEqual(["s1", "s2", "s3", "s4"]);
    expect(overall.every((r) => r.played === 3)).toBe(true);
    const semis = stages.filter((s) => s.specId === "s2").flatMap((s) => s.matches);
    const teams = new Set(semis.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
    expect([...teams].sort()).toEqual(["s1", "s2", "s3", "s4"]);
  });

  it("can send two wild cards from one group and none from another", () => {
    const groups = league({ crossLegs: 1 });
    const final = newStage("s2", {
      name: "Play-offs",
      kind: "KNOCKOUT",
      entries: [{ from: "BEST", stage: "s1", place: 2, count: 2, orLower: true }],
    });
    const ctx = context([groups, final], 8);
    // Teams of A (1, 4, 5, 8) beat everyone from B.
    const inA = (id: string | null) => ["s1", "s4", "s5", "s8"].includes(id ?? "");
    const { stages } = playAll(ctx, (m) =>
      inA(m.homeTeamId) === inA(m.awayTeamId)
        ? seedOf(m.homeTeamId) < seedOf(m.awayTeamId)
        : inA(m.homeTeamId),
    );
    const last = stages.find((s) => s.specId === "s2")?.matches[0];
    expect([last?.homeTeamId, last?.awayTeamId].sort()).toEqual(["s4", "s5"]);
  });

  it("checks that there are enough teams", () => {
    const final = (count: number) =>
      newStage("s2", {
        name: "Play-offs",
        kind: "KNOCKOUT",
        entries: [{ from: "BEST", stage: "s1", place: 3, count, orLower: true }],
      });
    expect(problems([league({}), final(4)], 8)).toEqual([]);
    expect(problems([league({}), final(5)], 8)).toEqual([
      "League has only 4 teams from place 3 down",
    ]);
  });
});

describe("adjustments and struck-out teams in a design", () => {
  const groups = league({});
  const final = newStage("s2", {
    name: "Final",
    kind: "KNOCKOUT",
    entries: [{ from: "PLACES", stage: "s1", first: 1, last: 1 }],
  });

  it("decide who goes through", () => {
    const ctx = context([groups, final], 8);
    const { stages } = playAll(ctx);
    const finalists = (teams: PlayContext["teams"]) => {
      const { matches } = settleDesign({ ...ctx, teams }, stages);
      const [m] = matches.filter((x) => x.stageId === "x-s2");
      return [m?.homeTeamId, m?.awayTeamId];
    };
    expect(finalists(ctx.teams)).toEqual(["s1", "s2"]);
    const change = (more: object) => ctx.teams.map((t) => (t.id === "s1" ? { ...t, ...more } : t));
    expect(finalists(change({ voided: true }))).toEqual(["s4", "s2"]);
    const deduct = (stage: string) => ({ adjustments: [{ points: -6, reason: "", stage }] });
    expect(finalists(change(deduct("s1")))).toEqual(["s4", "s2"]);
    expect(finalists(change(deduct("s2")))).toEqual(["s1", "s2"]);
  });

  it("follow a team into a table that carries everything over", () => {
    const second = league({
      id: "s2",
      groups: 1,
      carryOver: "ALL",
      entries: [{ from: "PLACES", stage: "s1", first: 1, last: 2 }],
    });
    const ctx = context([groups, second], 8);
    ctx.teams = ctx.teams.map((t) =>
      t.id === "s2" ? { ...t, adjustments: [{ points: -1, reason: "", stage: "s1" }] } : t,
    );
    const { stages } = playAll(ctx);
    const rows = stageTable(second, stages[2] as PlayedStage, ctx, stages);
    expect(rows?.find((r) => r.teamId === "s2")).toMatchObject({ adjustment: -1, points: 14 });
  });
});
