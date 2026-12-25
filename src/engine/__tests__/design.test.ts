import { describe, expect, it } from "vitest";
import { newStage } from "@/lib/design-schema";
import { designFromTemplate } from "@/lib/design-templates";
import {
  checkDesign,
  tieRuleFor,
  walkoverScoreFor,
  type Design,
  type Entry,
  type StageSpec,
} from "../design";

const all: Entry = { from: "SEEDS", first: 1, last: null };
const places = (stage: string, first: number, last: number): Entry => ({
  from: "PLACES",
  stage,
  first,
  last,
});
const groups = (fields: Partial<StageSpec> = {}) =>
  newStage("s1", { name: "Groups", kind: "LEAGUE", groups: 4, entries: [all], ...fields });
const knockout = (fields: Partial<StageSpec> = {}) =>
  newStage("s2", {
    name: "Knockout",
    kind: "KNOCKOUT",
    entries: [places("s1", 1, 2)],
    ...fields,
  });
const design = (...stages: StageSpec[]): Design => ({ stages, drawSeed: 1 });
const messages = (d: Design, teams: number) => checkDesign(d, teams).problems.map((p) => p.message);

describe("checkDesign", () => {
  it("accepts groups then a knockout and explains who goes where", () => {
    const { problems, stages } = checkDesign(design(groups(), knockout()), 16);
    expect(problems).toEqual([]);
    expect(stages).toEqual([
      {
        id: "s1",
        entrants: 16,
        groupSizes: [4, 4, 4, 4],
        matches: 24,
        exits: [
          { first: 1, last: 2, to: "s2", best: null },
          { first: 3, last: 4, to: null, best: null },
        ],
      },
      {
        id: "s2",
        entrants: 8,
        groupSizes: [8],
        matches: 7,
        exits: [{ first: 1, last: 8, to: null, best: null }],
      },
    ]);
  });

  const cases: Array<[string, Design, number, RegExp]> = [
    ["no stages", design(), 8, /Add a stage/],
    ["no teams chosen", design(groups({ groups: 1, entries: [] })), 8, /Choose which teams/],
    ["too few teams", design(groups({ groups: 1 })), 1, /At least 2 teams/],
    ["groups of one", design(groups(), knockout()), 6, /cannot fill 4 groups/],
    [
      "a place groups do not have",
      design(groups(), knockout({ entries: [places("s1", 1, 5)] })),
      16,
      /Place 5 of Groups is chosen, but it has 4 teams in its smallest group/,
    ],
    [
      "seeds that do not exist",
      design(groups({ groups: 1, entries: [{ from: "SEEDS", first: 1, last: 20 }] })),
      8,
      /numbers 1 to 20 of the team list, but there are 8 teams/,
    ],
    [
      "forgotten seeds",
      design(groups({ groups: 1, entries: [{ from: "SEEDS", first: 1, last: 5 }] })),
      8,
      /No stage takes number 6 to 8 of the team list/,
    ],
    [
      "a team in two stages",
      design(
        groups({ groups: 1 }),
        knockout({ entries: [places("s1", 1, 2), { from: "SEEDS", first: 1, last: 1 }] }),
      ),
      8,
      /More than one stage takes number 1 of the team list/,
    ],
    ["a later stage as origin", design(knockout(), groups()), 16, /must be played before/],
    [
      "a removed stage as origin",
      design(groups({ groups: 1 }), knockout({ entries: [places("s9", 1, 2)] })),
      8,
      /no longer exists/,
    ],
    [
      "one place used twice",
      design(
        groups(),
        knockout({ survivors: 2 }),
        newStage("s3", { name: "Cup", kind: "KNOCKOUT", entries: [places("s1", 2, 3)] }),
      ),
      16,
      /Place 2 of Groups already goes to Knockout/,
    ],
    [
      "places the wrong way round",
      design(groups(), knockout({ entries: [places("s1", 3, 1)] })),
      16,
      /wrong way round/,
    ],
    [
      "best teams without groups",
      design(
        groups({ groups: 1 }),
        knockout({ entries: [{ from: "BEST", stage: "s1", place: 2, count: 2 }] }),
      ),
      8,
      /no groups to compare/,
    ],
    [
      "best teams of every group",
      design(groups(), knockout({ entries: [{ from: "BEST", stage: "s1", place: 2, count: 4 }] })),
      16,
      /at most 3/,
    ],
    [
      "nobody eliminated",
      design(groups({ groups: 1 }), knockout({ survivors: 2 })),
      8,
      /fewer than 2 can be left/,
    ],
    [
      "too many Swiss rounds",
      design(groups({ groups: 1, kind: "SWISS", rounds: 8 })),
      8,
      /at most 7 rounds/,
    ],
    [
      "two-legged league matches",
      design(groups({ groups: 1, tie: { type: "TWO_LEGS", awayGoals: false } })),
      8,
      /Two-legged ties/,
    ],
    [
      "a random draw of qualified teams",
      design(groups(), knockout({ draw: "RANDOM" })),
      16,
      /can be drawn/,
    ],
    [
      "regions in a bracket",
      design(knockout({ entries: [all], draw: "REGIONAL" })),
      8,
      /needs a league/,
    ],
    [
      "results carried into groups",
      design(groups({ carryOver: "ALL" }), knockout()),
      16,
      /Earlier results/,
    ],
    [
      "a zone outside the table",
      design(
        groups({ groups: 1, zones: [{ name: "Relegation", first: 9, last: 10, tone: "DOWN" }] }),
      ),
      8,
      /Relegation marks places/,
    ],
    ["no champion from groups", design(groups()), 16, /single group/],
    [
      "no champion from a knockout",
      design(knockout({ entries: [all], survivors: 2 })),
      8,
      /until one team is left/,
    ],
    [
      "some opponents twice with an odd number of teams",
      design(groups({ groups: 1, extraMeetings: 4 })),
      9,
      /even number of teams/,
    ],
    [
      "some opponents twice in groups",
      design(groups({ extraMeetings: 1 }), knockout()),
      16,
      /need one table/,
    ],
    [
      "more second meetings than opponents",
      design(groups({ groups: 1, extraMeetings: 8 })),
      8,
      /at most 7 opponents once more/,
    ],
    ["far too many matches", design(groups({ groups: 1, legs: 4 })), 128, /The limit is 1500/],
    [
      "one match too many over two stages",
      design(groups({ groups: 1 }), knockout({ entries: [places("s1", 1, 17)] })),
      55,
      /This makes 1501 matches/,
    ],
    [
      "too many matches between groups",
      design(groups({ groups: 2, crossLegs: 1 })),
      60,
      /This makes 1770 matches/,
    ],
    [
      "too many second meetings",
      design(groups({ groups: 1, extraMeetings: 3 })),
      54,
      /This makes 1512 matches/,
    ],
    [
      "a repeated id",
      design(groups({ groups: 1 }), { ...knockout(), id: "s1", entries: [places("s1", 1, 2)] }),
      8,
      /same id/,
    ],
  ];
  for (const [name, d, teams, expected] of cases) {
    it(`refuses ${name}`, () => {
      expect(messages(d, teams)).toEqual(expect.arrayContaining([expect.stringMatching(expected)]));
    });
  }

  it("accepts exactly as many matches as allowed over two stages", () => {
    const d = design(groups({ groups: 1 }), knockout({ entries: [places("s1", 1, 16)] }));
    expect(checkDesign(d, 55)).toMatchObject({
      problems: [],
      stages: [{ matches: 1485 }, { matches: 15 }],
    });
  });

  it("counts the matches of a table in which some opponents meet twice", () => {
    expect(
      checkDesign(design(groups({ groups: 1, extraMeetings: 5 })), 10).stages[0]?.matches,
    ).toBe(70);
  });

  it("counts a third-place match only when there are semi-final losers", () => {
    const cup = design(knockout({ entries: [all], thirdPlaceMatch: true }));
    expect([2, 3, 4, 8].map((n) => checkDesign(cup, n).stages[0]?.matches)).toEqual([1, 2, 4, 8]);
  });

  it("knows templates do not fit every field", () => {
    expect(messages(designFromTemplate("groups-best-thirds", 24), 8).length).toBeGreaterThan(0);
  });
});

describe("rules of a match", () => {
  const spec = knockout({
    tie: { type: "TWO_LEGS", awayGoals: false },
    finalTie: { type: "SINGLE" },
  });

  it("gives only the final its own rule", () => {
    expect(tieRuleFor(spec, { round: 3, position: 1 }, 3)).toEqual({ type: "SINGLE" });
    expect(tieRuleFor(spec, { round: 3, position: 2 }, 3).type).toBe("TWO_LEGS");
    expect(tieRuleFor(spec, { round: 2, position: 1 }, 3).type).toBe("TWO_LEGS");
    expect(tieRuleFor({ ...spec, survivors: 2 }, { round: 3, position: 1 }, 3).type).toBe(
      "TWO_LEGS",
    );
  });

  it("awards a series outright in a walkover", () => {
    const fallback = { winner: 3, loser: 0 };
    expect(walkoverScoreFor({ type: "BEST_OF", games: 7 }, fallback)).toEqual({
      winner: 4,
      loser: 0,
    });
    expect(walkoverScoreFor({ type: "SINGLE" }, fallback)).toBe(fallback);
  });
});

it("reports a wrong entry once, not the empty stage that follows from it", () => {
  const { problems } = checkDesign(
    design(groups({ groups: 2 }), knockout({ entries: [places("s1", 5, 6)] })),
    8,
  );
  expect(problems.filter((p) => p.stage === "s2")).toHaveLength(1);
});
