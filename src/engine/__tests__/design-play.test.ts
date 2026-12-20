import { describe, expect, it } from "vitest";
import { newStage } from "@/lib/design-schema";
import { DESIGN_TEMPLATES, designFromTemplate } from "@/lib/design-templates";
import { checkDesign, type Design, type StageSpec } from "../design";
import {
  parseRankingKey,
  planDesign,
  settleDesign,
  stageTable,
  type DesignTeam,
  type PlayContext,
  type PlayedStage,
} from "../design-play";
import { createRng } from "../random";
import { DEFAULT_STANDINGS_CONFIG, type Match } from "../types";

const field = (n: number): DesignTeam[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `t${String(i + 1).padStart(3, "0")}`,
    name: `Team ${i + 1}`,
    seed: i + 1,
    region: ["North", "South", "East", "West"][i % 4],
  }));

const context = (design: Design, n: number): PlayContext => ({
  design,
  teams: field(n),
  standings: DEFAULT_STANDINGS_CONFIG,
});

/** Who wins a match: by default always the better seed. */
type Decide = (match: Match) => [home: number, away: number];
const bySeed: Decide = (m) =>
  (m.homeTeamId as string) < (m.awayTeamId as string) ? [2, 0] : [0, 2];

const withResult = (m: Match, [homeScore, awayScore]: [number, number]): Match => ({
  ...m,
  status: "FINISHED",
  homeScore,
  awayScore,
  winnerTeamId: homeScore > awayScore ? m.homeTeamId : awayScore > homeScore ? m.awayTeamId : null,
});

function settle(ctx: PlayContext, stages: PlayedStage[]) {
  const settled = settleDesign(ctx, stages);
  return {
    settled,
    stages: stages.map((s) => ({
      ...s,
      matches: settled.matches.filter((m) => m.stageId === s.id),
    })),
  };
}

/** Play every open match until nothing is left, one at a time. */
function playOut(ctx: PlayContext, decide: Decide = bySeed, start?: PlayedStage[]) {
  let stages = start ?? planDesign(ctx, "x-");
  for (let step = 0; step < 4000; step++) {
    const open = stages.flatMap((s) => s.matches).find((m) => m.status === "SCHEDULED");
    if (!open) break;
    stages = stages.map((s) => ({
      ...s,
      matches: s.matches.map((m) => (m.id === open.id ? withResult(m, decide(m)) : m)),
    }));
    const next = settle(ctx, stages);
    expect(next.settled.invalidated).toEqual([]);
    stages = next.stages;
  }
  return { stages, complete: settleDesign(ctx, stages).complete };
}

const champion = (stages: PlayedStage[]) => {
  const last = stages[stages.length - 1] as PlayedStage;
  const finals = last.matches.filter((m) => m.bracket === "GRAND_FINAL" || m.bracket === null);
  return finals
    .filter((m) => m.winnerTeamId !== null && m.position === 1)
    .sort((a, b) => b.round - a.round)[0]?.winnerTeamId;
};
const spec = (design: Design, id: string) => design.stages.find((s) => s.id === id) as StageSpec;
const teamsIn = (stage: PlayedStage | undefined) =>
  [...new Set(stage?.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]).filter(Boolean))].sort();

describe("every template", () => {
  for (const template of DESIGN_TEMPLATES) {
    it(`${template.name}: valid, and plays to the end for any team count`, () => {
      const counts = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13].map((k) => template.minTeams + k);
      for (const n of [...counts, template.typicalTeams]) {
        const design = designFromTemplate(template.id, n);
        const check = checkDesign(design, n);
        expect(check.problems, `${n} teams`).toEqual([]);

        const random = createRng(n);
        const { stages, complete } = playOut(context(design, n), () =>
          random() < 0.5 ? [1, 0] : [0, 1],
        );
        expect(complete, `${n} teams`).toBe(true);
        // The promised number of matches is an upper limit, reached unless byes or a reset drop out.
        for (const summary of check.stages) {
          const real = stages
            .filter((s) => s.specId === summary.id)
            .flatMap((s) => s.matches)
            .filter((m) => m.homeScore !== null).length;
          // A Swiss stage that ends at a record depends on who beats whom.
          const spread = template.id === "swiss-record" ? 4 : 0;
          expect(real).toBeLessThanOrEqual(summary.matches + spread);
          expect(real).toBeGreaterThanOrEqual(summary.matches - 1 - spread);
        }
        const ids = stages.flatMap((s) => s.matches.map((m) => m.id));
        expect(new Set(ids).size).toBe(ids.length);
      }
    });
  }

  it("is won by the top seed when the better team always wins", () => {
    for (const template of DESIGN_TEMPLATES) {
      const n = template.typicalTeams;
      const ctx = context(designFromTemplate(template.id, n), n);
      const { stages } = playOut(ctx);
      const final = stages[stages.length - 1] as PlayedStage;
      // Where every group has its own winner, the top seed is in the first.
      const last = spec(ctx.design, final.specId).separateWinners
        ? (stages.find((s) => s.specId === final.specId) as PlayedStage)
        : final;
      const table = stageTable(spec(ctx.design, last.specId), last, ctx, stages);
      expect(table ? table[0]?.teamId : champion(stages), template.id).toBe("t001");
    }
  });
});

describe("advancement", () => {
  it("sends the right places to the right stages", () => {
    const ctx = context(designFromTemplate("page-playoffs", 6), 6);
    const { stages } = playOut(ctx);
    const teams = Object.fromEntries(stages.map((s) => [s.specId, teamsIn(s)]));
    expect(teams.s2).toEqual(["t001", "t002"]);
    expect(teams.s3).toEqual(["t003", "t004"]);
    expect(teams.s4).toEqual(["t002", "t003"]);
    expect(teams.s5).toEqual(["t001", "t002"]);
  });

  it("lets direct qualifiers wait and reseeds play-off winners behind them", () => {
    const ctx = context(designFromTemplate("league-phase", 36), 36);
    const { stages } = playOut(ctx);
    const ko = stages.find((s) => s.specId === "s3") as PlayedStage;
    const firstRound = ko.matches.filter((m) => m.round === 1);
    expect(firstRound).toHaveLength(8);
    for (const m of firstRound) {
      const sources = [m.homeSource, m.awaySource].map((s) =>
        s?.type === "groupRank" ? parseRankingKey(s.group).stage : null,
      );
      expect(sources).toEqual(["s1", "s2"]);
    }
  });

  it("keeps the best third-placed teams away from their own group winner", () => {
    for (let seed = 1; seed <= 15; seed++) {
      const design = { ...designFromTemplate("groups-best-thirds", 24), drawSeed: seed };
      const random = createRng(seed);
      const ctx = context(design, 24);
      const { stages } = playOut(ctx, () => (random() < 0.5 ? [2, 1] : [0, 1]));
      const groupOf = new Map(
        stages
          .filter((s) => s.type === "GROUP")
          .flatMap((s) => teamsIn(s).map((t) => [t, s.groupLabel])),
      );
      const ko = stages.find((s) => s.specId === "s2") as PlayedStage;
      const first = ko.matches.filter((m) => m.round === 1);
      expect(first).toHaveLength(8);
      for (const m of first)
        expect(groupOf.get(m.homeTeamId as string)).not.toBe(groupOf.get(m.awayTeamId as string));
    }
  });

  it("compares best-placed teams per match when groups differ in size", () => {
    // Group A has three teams, B two: both runners-up lose once; A's also wins once.
    const design: Design = {
      drawSeed: 1,
      stages: [
        newStage("s1", {
          name: "Groups",
          kind: "LEAGUE",
          groups: 2,
          entries: [{ from: "SEEDS", first: 1, last: null }],
        }),
        newStage("s2", {
          name: "Final",
          kind: "KNOCKOUT",
          entries: [
            { from: "PLACES", stage: "s1", first: 1, last: 1 },
            { from: "BEST", stage: "s1", place: 2, count: 1 },
          ],
        }),
      ],
    };
    const ctx = context(design, 5);
    expect(checkDesign(design, 5).problems).toEqual([]);
    const { stages } = playOut(ctx);
    expect(teamsIn(stages.find((s) => s.specId === "s2"))).toEqual(["t001", "t002", "t004"]);
  });

  it("counts earlier results in a split league", () => {
    const ctx = context(designFromTemplate("split-league", 6), 6);
    const { stages } = playOut(ctx);
    const top = stages.find((s) => s.specId === "s3") as PlayedStage;
    const all = stageTable(spec(ctx.design, "s3"), top, ctx, stages);
    // Five matches before the split and two after it.
    expect(all?.map((r) => [r.teamId, r.played, r.points])).toEqual([
      ["t001", 7, 21],
      ["t002", 7, 15],
      ["t003", 7, 9],
    ]);
    const mutual = stageTable(
      { ...spec(ctx.design, "s3"), carryOver: "HEAD_TO_HEAD" },
      top,
      ctx,
      stages,
    );
    expect(mutual?.map((r) => r.played)).toEqual([4, 4, 4]);
  });
});

describe("editing results", () => {
  it("runs a change through every later stage, and is stable afterwards", () => {
    const ctx = context(designFromTemplate("stepladder", 5), 5);
    const { stages } = playOut(ctx);
    const league = stages[0] as PlayedStage;
    // t005 now beats everyone, so the whole ladder has other teams.
    const edited = stages.map((s) =>
      s.id !== league.id
        ? s
        : {
            ...s,
            matches: s.matches.map((m) =>
              [m.homeTeamId, m.awayTeamId].includes("t005")
                ? withResult(m, m.homeTeamId === "t005" ? [9, 0] : [0, 9])
                : m,
            ),
          },
    );
    const { settled, stages: after } = settle(ctx, edited);
    expect(settled.invalidated).toHaveLength(3);
    expect(settled.complete).toBe(false);
    const again = settleDesign(ctx, after);
    expect(again.invalidated).toEqual([]);
    expect(again.matches).toEqual(settled.matches);
  });

  it("starts a Swiss stage again when other teams reach it", () => {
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
    const ctx = context(design, 8);
    expect(planDesign(ctx, "x-")[1]?.matches).toEqual([]);
    const { stages, complete } = playOut(ctx);
    expect(complete).toBe(true);
    expect(stages[1]?.matches).toHaveLength(4);

    const upset = stages.map((s, i) => ({
      ...s,
      matches: i === 0 ? s.matches.map((m, k) => (k === 0 ? withResult(m, [0, 5]) : m)) : s.matches,
    }));
    const { settled } = settle(ctx, upset);
    expect(settled.removed).toHaveLength(4);
    expect(settled.invalidated).toHaveLength(4);
    expect(settled.added).toHaveLength(2);
    expect(settled.matches.filter((m) => m.stageId === "x-s2")).toHaveLength(2);

    // Clearing the qualifier instead leaves the Swiss stage without teams.
    const cleared = stages.map((s, i) => ({
      ...s,
      matches:
        i === 0
          ? s.matches.map((m, k) =>
              k === 0
                ? {
                    ...m,
                    status: "SCHEDULED" as const,
                    homeScore: null,
                    awayScore: null,
                    winnerTeamId: null,
                  }
                : m,
            )
          : s.matches,
    }));
    expect(settle(ctx, cleared).settled.matches.filter((m) => m.stageId === "x-s2")).toEqual([]);
  });
});

describe("parseRankingKey", () => {
  it("reads all three kinds", () => {
    expect(parseRankingKey("s1")).toEqual({ stage: "s1", group: null, bestOfPlace: null });
    expect(parseRankingKey("s1:AB")).toEqual({ stage: "s1", group: "AB", bestOfPlace: null });
    expect(parseRankingKey("s1:#3>s2")).toEqual({ stage: "s1", group: null, bestOfPlace: 3 });
  });
});
