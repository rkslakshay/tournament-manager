import { describe, expect, it } from "vitest";
import { designFromTemplate } from "@/lib/design-templates";
import { planStages } from "@/lib/plan-stages";
import type { PublicView } from "@/lib/public-view";
import { parseTournamentConfig, type TournamentConfigInput } from "@/lib/tournament-config";
import {
  configOf,
  indexMatches,
  isAutoDecided,
  placesOf,
  roundsOf,
  slotText,
  specOf,
  stageTitle,
  teamNamer,
  withOptimisticResult,
  allowsDraws,
} from "@/lib/view-model";

/** A public view built from generated fixtures, as the server would return it. */
function viewFor(input: TournamentConfigInput, teamCount: number): PublicView {
  const config = parseTournamentConfig(input);
  const teams = Array.from({ length: teamCount }, (_, i) => ({
    id: `t${i + 1}`,
    name: `Team ${i + 1}`,
    seed: i + 1,
  }));
  const plan = planStages(config, teams, "");
  return {
    tournament: {
      slug: "x",
      name: "X",
      sport: "Football",
      status: "IN_PROGRESS",
      format: config.format,
      basis: null,
      rules: {
        legs: config.legs,
        pointsForWin: config.pointsForWin,
        pointsForDraw: config.pointsForDraw,
        pointsForLoss: config.pointsForLoss,
        pointsForNarrowWin: config.pointsForNarrowWin ?? null,
        pointsForNarrowLoss: config.pointsForNarrowLoss ?? null,
        bonus: config.bonus ?? null,
        overs: config.overs ?? null,
        swissEnding: config.swissEnding ?? null,
        allowDraws: config.allowDraws ?? true,
        matchRule: config.matchRule ?? null,
        swissRounds: config.swissRounds ?? null,
        walkoverScore: config.walkoverScore,
        custom: config.custom ?? null,
        tiebreakers: config.tiebreakers,
        thirdPlaceMatch: config.thirdPlaceMatch,
        grandFinalReset: config.grandFinalReset,
        groups: config.groups ?? null,
        advancePerGroup: config.advancePerGroup ?? null,
      },
      signUpOpen: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    teams: teams.map((t) => ({
      ...t,
      groupLabel: plan.groupOf[t.id] ?? null,
      region: null,
      rating: null,
      withdrawn: false,
      voided: false,
      adjustments: [],
    })),
    venues: [],
    stages: plan.stages.map((s) => ({
      ...s,
      specId: s.specId ?? null,
      standings: null,
      overall: null,
      matches: s.matches.map((m) => ({
        ...m,
        decidedBy: null,
        rule: { type: "SINGLE" as const },
        games: null,
        details: null,
        scheduledAt: null,
        venueId: null,
        version: 0,
      })),
    })),
    championTeamId: null,
    groupWinners: [],
  };
}

describe("view model", () => {
  it("labels single-elimination rounds and describes pending slots", () => {
    const view = viewFor({ format: "SINGLE_ELIM", thirdPlaceMatch: true }, 6);
    const stage = view.stages[0]!;
    expect(stageTitle(stage, specOf(view, stage))).toBe("Knockout");
    expect(roundsOf(view, stage).map((r) => [r.title, r.matches.length])).toEqual([
      ["Quarter-finals", 4],
      ["Semi-finals", 2],
      ["Final", 2],
    ]);
    const index = indexMatches(view);
    const semi = stage.matches.find((m) => m.id === "r2m1")!;
    expect(slotText(view, index, semi, "home")).toBe("Team 1");
    expect(slotText(view, index, semi, "away")).toBe("Winner of QF 2");
    const bye = stage.matches.find((m) => m.id === "r1m1")!;
    expect(isAutoDecided(bye)).toBe(true);
    expect(slotText(view, index, bye, "away")).toBe("Bye");
    expect(index.get("3rd")?.label).toBe("3rd place");
  });

  it("orders double-elimination rounds: winners, losers, then one grand-final group", () => {
    const view = viewFor({ format: "DOUBLE_ELIM" }, 4);
    const titles = roundsOf(view, view.stages[0]!).map((r) => r.title);
    expect(titles).toEqual([
      "Winners semi-finals",
      "Winners final",
      "Losers round 1",
      "Losers round 2",
      "Grand final",
    ]);
    expect(roundsOf(view, view.stages[0]!).at(-1)!.matches).toHaveLength(2);
    expect(stageTitle(view.stages[0]!)).toBe("Bracket");
  });

  it("titles groups and describes group-rank slots", () => {
    const view = viewFor({ format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2 }, 8);
    expect(view.stages.map((s) => stageTitle(s))).toEqual(["Group A", "Group B", "Knockout"]);
    const index = indexMatches(view);
    const ko = view.stages[2]!.matches[0]!;
    expect(slotText(view, index, ko, "home")).toBe("Group A 1st");
    expect(roundsOf(view, view.stages[0]!)[0]!.title).toBe("Round 1");
  });

  it("names teams and rebuilds the config", () => {
    const view = viewFor({ format: "ROUND_ROBIN", legs: 2, pointsForWin: 2 }, 3);
    expect(stageTitle(view.stages[0]!)).toBe("League");
    expect(teamNamer(view)("t2")).toBe("Team 2");
    expect(teamNamer(view)(null)).toBe("TBD");
    expect(teamNamer(view)("zz")).toBe("Unknown team");
    expect(configOf(view)).toMatchObject({ format: "ROUND_ROBIN", legs: 2, pointsForWin: 2 });
  });
});

describe("custom formats", () => {
  it("names stages, rounds and slots after the design", () => {
    const view = viewFor({ format: "CUSTOM", custom: designFromTemplate("page-playoffs", 5) }, 5);
    const index = indexMatches(view);
    const byStage = (id: string) => view.stages.find((s) => s.specId === id)!;
    expect(view.stages.map((s) => stageTitle(s, specOf(view, s)))).toEqual([
      "League",
      "Qualifier 1",
      "Eliminator",
      "Qualifier 2",
      "Final",
    ]);
    const second = byStage("s4").matches[0]!;
    expect(index.get(second.id)?.label).toBe("Qualifier 2");
    expect(roundsOf(view, byStage("s4"))[0]?.title).toBe("Qualifier 2");
    expect(slotText(view, index, second, "home")).toBe("Qualifier 1 runner-up");
    expect(slotText(view, index, second, "away")).toBe("Eliminator winner");
    expect(slotText(view, index, byStage("s2").matches[0]!, "home")).toBe("League 1st");
    expect(roundsOf(view, byStage("s5"))[0]?.title).toBe("Final");
  });

  it("says what the places of a table lead to", () => {
    const custom = viewFor({ format: "CUSTOM", custom: designFromTemplate("page-playoffs", 8) }, 8);
    expect(placesOf(custom, custom.stages[0]!).map((p) => [p.first, p.last, p.text])).toEqual([
      [1, 2, "Qualifier 1"],
      [3, 4, "Eliminator"],
    ]);
    const groups = viewFor({ format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 1 }, 8);
    expect(placesOf(groups, groups.stages[1]!).map((p) => p.text)).toEqual(["Knockout"]);
    const league = viewFor({ format: "ROUND_ROBIN" }, 4);
    expect(placesOf(league, league.stages[0]!)).toEqual([]);
  });

  it("numbers the matches of a round that several teams survive", () => {
    const view = viewFor(
      { format: "CUSTOM", custom: designFromTemplate("qualifying-groups", 12) },
      12,
    );
    const labels = [...indexMatches(view).values()]
      .filter((i) => i.stage.specId === "s1")
      .map((i) => i.label);
    expect(labels).toContain("Qualifying round 2");
    expect(labels).not.toContain("3rd place");
  });
});

describe("withOptimisticResult", () => {
  it("applies one result without touching anything else", () => {
    const view = viewFor({ format: "ROUND_ROBIN" }, 4);
    const target = view.stages[0]!.matches[0]!;
    const next = withOptimisticResult(view, target.id, 0, 2);
    const updated = next.stages[0]!.matches[0]!;
    expect(updated).toMatchObject({
      status: "FINISHED",
      homeScore: 0,
      awayScore: 2,
      winnerTeamId: target.awayTeamId,
    });
    expect(next.stages[0]!.matches.slice(1)).toEqual(view.stages[0]!.matches.slice(1));
    expect(
      withOptimisticResult(view, target.id, 1, 1).stages[0]!.matches[0]!.winnerTeamId,
    ).toBeNull();
    expect(
      withOptimisticResult(view, target.id, 1, 1, "t9").stages[0]!.matches[0]!.winnerTeamId,
    ).toBe("t9");
    expect(allowsDraws(view, view.stages[0]!)).toBe(true);
    const swiss = viewFor({ format: "SWISS" }, 4);
    expect(allowsDraws(swiss, swiss.stages[0]!)).toBe(true);
    const cup = viewFor({ format: "SINGLE_ELIM" }, 2);
    expect(allowsDraws(cup, cup.stages[0]!)).toBe(false);
  });
});
