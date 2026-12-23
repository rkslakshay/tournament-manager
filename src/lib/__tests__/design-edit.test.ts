import { describe, expect, it } from "vitest";
import { checkDesign, type Design, type StageKind } from "@/engine/design";
import { addStage, asDesign, moveStage, removeStage, suggestEntry } from "@/lib/design-edit";
import { DESIGN_TEMPLATES, designFromTemplate, refit } from "@/lib/design-templates";
import { STAGE_KIND_LABELS } from "@/lib/design-schema";
import { FLOW, stageFlow, stageStory } from "@/lib/stage-flow";
import { FORMATS } from "@/lib/tournament-config";

const KINDS = Object.keys(STAGE_KIND_LABELS) as StageKind[];
const empty: Design = { stages: [], drawSeed: 1 };
const problems = (design: Design, teams: number) =>
  checkDesign(design, teams).problems.map((p) => p.message);

describe("addStage", () => {
  it("gives a design that works, for every order of two kinds", () => {
    for (const teams of [4, 7, 16, 40]) {
      for (const first of KINDS) {
        for (const second of KINDS) {
          const design = addStage(addStage(empty, first, teams), second, teams);
          expect(problems(design, teams), `${first} then ${second}, ${teams}`).toEqual([]);
        }
      }
    }
  });

  it("works after a final between two teams, and for the smallest tournaments", () => {
    const finals = designFromTemplate("page-playoffs", 8);
    for (const kind of KINDS) {
      expect(problems(addStage(finals, kind, 8), 8), kind).toEqual([]);
      for (const teams of [2, 3])
        expect(problems(addStage(addStage(empty, kind, teams), kind, teams), teams)).toEqual([]);
    }
  });

  it("takes the first two of every group, and names stages apart", () => {
    let design = designFromTemplate("groups-double", 16);
    design = { ...design, stages: design.stages.slice(0, 1) };
    design = addStage(addStage(design, "LEAGUE", 16), "LEAGUE", 16);
    expect(design.stages.map((s) => [s.id, s.name])).toEqual([
      ["s1", "Group stage"],
      ["s2", "League"],
      ["s3", "League 2"],
    ]);
    expect(design.stages[1]?.entries).toEqual([{ from: "PLACES", stage: "s1", first: 1, last: 2 }]);
  });
});

describe("removeStage", () => {
  it("passes the teams on to the stages that were fed by it", () => {
    const design = removeStage(designFromTemplate("league-semis", 8), "s1");
    expect(design.stages).toHaveLength(1);
    expect(design.stages[0]?.entries).toEqual([{ from: "SEEDS", first: 1, last: null }]);
    expect(problems(design, 8)).toEqual([]);
    expect(removeStage(design, "s9")).toBe(design);
  });

  it("gives the teams to one stage only", () => {
    const design = removeStage(designFromTemplate("cup-and-plate", 16), "s1");
    expect(design.stages.map((s) => s.entries.length)).toEqual([1, 0]);
  });
});

describe("moveStage", () => {
  it("keeps teams flowing forwards when linked stages trade places", () => {
    const design = moveStage(designFromTemplate("league-semis", 8), "s2", -1);
    expect(design.stages.map((s) => [s.id, s.name])).toEqual([
      ["s1", "Play-offs"],
      ["s2", "League"],
    ]);
    expect(problems(design, 8)).toEqual([]);
  });

  it("only changes the order of stages that do not depend on each other", () => {
    const before = designFromTemplate("cup-and-plate", 16);
    const after = moveStage(before, "s3", -1);
    expect(after.stages.map((s) => s.id)).toEqual(["s1", "s3", "s2"]);
    expect(moveStage(before, "s1", -1)).toBe(before);
    expect(moveStage(before, "s3", 1)).toBe(before);
  });
});

describe("asDesign", () => {
  it("shows every ordinary format as stages that work", () => {
    for (const format of FORMATS.filter((f) => f !== "CUSTOM")) {
      const design = asDesign({ format, groups: 2, advancePerGroup: 2 }, 8);
      expect(problems(design, 8), format).toEqual([]);
    }
    expect(asDesign({ format: "CUSTOM" }, 8).stages).toEqual([]);
  });

  it("plays two legs in knockouts only", () => {
    const matchRule = { type: "TWO_LEGS", awayGoals: false } as const;
    const design = asDesign(
      { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2, matchRule },
      8,
    );
    expect(design.stages.map((s) => s.tie.type)).toEqual(["SINGLE", "TWO_LEGS"]);
  });
});

describe("stageFlow", () => {
  it("puts stages in columns and says where every place leads", () => {
    const flow = stageFlow(designFromTemplate("page-playoffs", 10), 10);
    expect(flow.nodes.map((n) => [n.name, n.x / (FLOW.node + FLOW.gap)])).toEqual([
      ["League", 0],
      ["Qualifier 1", 1],
      ["Eliminator", 1],
      ["Qualifier 2", 2],
      ["Final", 3],
    ]);
    expect(flow.nodes[0]?.rows.map((r) => [r.places, r.text, r.tone])).toEqual([
      ["1 to 2", "Qualifier 1", "THROUGH"],
      ["3 to 4", "Eliminator", "THROUGH"],
      ["5 to 10", "Out", "OUT"],
    ]);
    expect(flow.edges).toHaveLength(6);
    // Only the winner of Qualifier 1 skips a column, and its line has room above every box.
    const over = flow.edges.filter((e) => e.over !== null);
    expect(over).toMatchObject([{ from: "s2", to: "s5" }]);
    expect(Math.min(...flow.nodes.map((n) => n.y))).toBeGreaterThan(over[0]?.over as number);
    expect(flow.nodes[4]?.rows[0]).toMatchObject({ text: "Champion", tone: "WINNER" });
  });

  it("counts the opponents met once more in words", () => {
    const design = designFromTemplate("page-playoffs", 8);
    const facts = (extraMeetings: number) => {
      const [league, ...rest] = design.stages;
      return stageFlow({ ...design, stages: [{ ...league!, extraMeetings }, ...rest] }, 8).nodes[0]
        ?.facts[1];
    };
    expect(facts(1)).toBe("1 opponent once more");
    expect(facts(3)).toBe("3 opponents once more");
  });

  it("gives a side stage one winner, and never calls several places the winner", () => {
    const rows = (d: Design, id: string) =>
      stageFlow(d, 8)
        .nodes.find((n) => n.id === id)
        ?.rows.map((r) => `${r.places}: ${r.text}`);
    const design = designFromTemplate("cup-and-plate", 8);
    const plate = design.stages[1]?.id as string;
    expect(rows(design, plate)).toEqual(["1st: Stage winner", "2 to 4: Final places"]);

    // Without the cup nobody takes the top two of each pool.
    const pools = design.stages[0]?.id as string;
    expect(rows({ ...design, stages: design.stages.slice(0, 2) }, pools)).toEqual([
      "1 to 2: Finish here",
      "3 to 4: Plate",
    ]);
  });

  it("draws every template without boxes on top of each other", () => {
    for (const { id, typicalTeams } of DESIGN_TEMPLATES) {
      const flow = stageFlow(designFromTemplate(id, typicalTeams), typicalTeams);
      for (const a of flow.nodes) {
        expect(a.y + a.height, id).toBeLessThanOrEqual(flow.height);
        for (const b of flow.nodes) {
          if (a !== b && a.x === b.x && a.y <= b.y) expect(a.y + a.height).toBeLessThan(b.y);
        }
      }
    }
  });
});

describe("suggestEntry", () => {
  const league = addStage(empty, "LEAGUE", 8);

  it("offers the next places that are still free", () => {
    const two = addStage(league, "KNOCKOUT", 8);
    const [first, second] = two.stages.map((s) => s.id) as [string, string];
    const taken = two.stages[1]!.entries[0]!;
    expect(taken).toMatchObject({ from: "PLACES", stage: first, first: 1 });
    const next = (taken as { last: number }).last + 1;
    expect(suggestEntry(two, second, 8)).toEqual({
      from: "PLACES",
      stage: first,
      first: next,
      last: next + 1,
    });
  });

  it("offers teams nobody uses when no places are free", () => {
    const design: Design = {
      ...league,
      stages: [{ ...league.stages[0]!, entries: [{ from: "SEEDS", first: 1, last: 5 }] }],
    };
    const id = design.stages[0]!.id;
    expect(suggestEntry(design, id, 8)).toEqual({ from: "SEEDS", first: 6, last: null });
    expect(suggestEntry(league, league.stages[0]!.id, 8)).toMatchObject({ from: "SEEDS" });
  });

  it("gives a usable first choice for the stage the organizer picks", () => {
    const groups: Design = { ...league, stages: [{ ...league.stages[0]!, groups: 4 }] };
    const design = addStage(groups, "KNOCKOUT", 16);
    const [from, id] = design.stages.map((s) => s.id) as [string, string];
    const bare = { ...design, stages: [groups.stages[0]!, { ...design.stages[1]!, entries: [] }] };
    expect(suggestEntry(bare, id, 16, { kind: "PLACES", stage: from })).toEqual({
      from: "PLACES",
      stage: from,
      first: 1,
      last: 2,
    });
    expect(suggestEntry(bare, id, 16, { kind: "BEST", stage: from })).toEqual({
      from: "BEST",
      stage: from,
      place: 1,
      count: 2,
    });
  });
});

describe("refit", () => {
  it("makes a ready-made format again for another number of teams, and then leaves it alone", () => {
    for (const t of DESIGN_TEMPLATES) {
      const made = designFromTemplate(t.id, t.minTeams + 8);
      for (const teams of [t.minTeams, t.minTeams + 3, t.minTeams + 9]) {
        const fitted = refit(made, teams) ?? made;
        expect(problems(fitted, teams), `${t.id} ${teams}`).toEqual([]);
        expect(refit(fitted, teams)).toBeNull();
      }
    }
  });

  it("keeps how matches are decided, and never touches stages changed by hand", () => {
    const made = designFromTemplate("promotion-league", 12);
    const bestOf3 = { type: "BEST_OF" as const, games: 3 as const };
    const played = { ...made, stages: made.stages.map((s) => ({ ...s, tie: bestOf3 })) };
    expect(refit(played, 10)!.stages.every((s) => s.tie.type === "BEST_OF")).toBe(true);
    const mine = { ...made, stages: made.stages.map((s) => ({ ...s, name: "My stage" })) };
    expect(refit(mine, 10)).toBeNull();
  });
});

describe("stageStory", () => {
  it("says who plays, how, and what comes next", () => {
    const design = asDesign({ format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2 }, 9);
    expect(stageStory(design, 9).map((s) => s.text)).toEqual([
      `9 teams in 2 groups of 4 or 5. Everyone in a group plays everyone else in it once. The top 2 of each group go on to ${design.stages[1]!.name}. The rest are out.`,
      "4 teams. The loser of each match is out, until one team is left. The winner is the champion.",
    ]);
  });

  it("talks about winners and losers when a stage is one match", () => {
    expect(stageStory(designFromTemplate("page-playoffs", 8), 8).map((s) => s.text)).toEqual([
      "8 teams. Everyone plays everyone once. The top 2 go on to Qualifier 1. Places 3 and 4 go on to Eliminator. The rest are out.",
      "2 teams play one match. The winner goes on to Final. The loser goes on to Qualifier 2.",
      "2 teams play one match. The winner goes on to Qualifier 2. The loser is out.",
      "2 teams play one match. The winner goes on to Final. The loser is out.",
      "2 teams play one match. The winner is the champion.",
    ]);
  });

  it("does not send the loser on and out at the same time", () => {
    const made = designFromTemplate("page-playoffs", 8);
    const design = { ...made, stages: made.stages.filter((s) => s.name !== "Final") };
    expect(stageStory(design, 8)[1]!.text).toBe(
      "2 teams play one match. The loser goes on to Qualifier 2. The winner does not go on.",
    );
  });

  it("has a sentence for every stage of every template", () => {
    for (const t of DESIGN_TEMPLATES) {
      const story = stageStory(designFromTemplate(t.id, 16), 16);
      expect(story).toHaveLength(designFromTemplate(t.id, 16).stages.length);
      for (const { text } of story) expect(text).not.toMatch(/undefined|null|NaN|Infinity/);
    }
  });
});
