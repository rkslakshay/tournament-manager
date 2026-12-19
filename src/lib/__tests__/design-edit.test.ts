import { describe, expect, it } from "vitest";
import { checkDesign, type Design, type StageKind } from "@/engine/design";
import { addStage, asDesign, moveStage, removeStage } from "@/lib/design-edit";
import { DESIGN_TEMPLATES, designFromTemplate } from "@/lib/design-templates";
import { STAGE_KIND_LABELS } from "@/lib/design-schema";
import { FLOW, stageFlow } from "@/lib/stage-flow";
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
