import { describe, expect, it } from "vitest";
import { checkDesign, type Entry, type StageSpec } from "@/engine/design";
import { newStage } from "@/lib/design-schema";

/**
 * Shapes of real competitions whose rules were read (sources: research/official.json, shown in
 * docs/RESEARCH_CATALOGUE.md). The expected numbers of teams and matches follow from those rules.
 * Only the shape is checked here: who plays, how often, and who goes on.
 */
const seeds = (first: number, last: number | null = null): Entry => ({
  from: "SEEDS",
  first,
  last,
});
const places = (stage: string, first: number, last: number): Entry => ({
  from: "PLACES",
  stage,
  first,
  last,
});
const best = (stage: string, place: number, count: number): Entry => ({
  from: "BEST",
  stage,
  place,
  count,
});
const league = (
  id: string,
  entries: Entry[],
  groups: number,
  fields: Partial<StageSpec> = {},
): StageSpec => newStage(id, { name: id, kind: "LEAGUE", entries, groups, ...fields });
const knockout = (id: string, entries: Entry[], fields: Partial<StageSpec> = {}): StageSpec =>
  newStage(id, { name: id, kind: "KNOCKOUT", entries, ...fields });
const twoLegs = { tie: { type: "TWO_LEGS", awayGoals: false } } as const;

interface Shape {
  name: string;
  teams: number;
  stages: StageSpec[];
  /** Matches per stage; a two-legged tie counts once. */
  matches: number[];
}

const SHAPES: Shape[] = [
  {
    name: "ICC Men's T20 World Cup 2026",
    teams: 20,
    stages: [
      league("First round", [seeds(1)], 4),
      league("Super Eights", [places("First round", 1, 2)], 2),
      knockout("Knockout", [places("Super Eights", 1, 2)]),
    ],
    matches: [40, 12, 3],
  },
  {
    name: "Rugby World Cup 2027",
    teams: 24,
    stages: [
      league("Pools", [seeds(1)], 6, { draw: "POTS" }),
      knockout("Knockout", [places("Pools", 1, 2), best("Pools", 3, 4)]),
    ],
    matches: [36, 15],
  },
  {
    name: "All-Ireland Senior Football Championship 2026",
    teams: 16,
    stages: [
      knockout("Round 1", [seeds(1)], { survivors: 8 }),
      knockout("Round 2A", [places("Round 1", 1, 8)], { survivors: 4 }),
      knockout("Round 2B", [places("Round 1", 9, 16)], { survivors: 4 }),
      knockout("Round 3", [places("Round 2A", 5, 8), places("Round 2B", 1, 4)], { survivors: 4 }),
      knockout("Finals", [places("Round 2A", 1, 4), places("Round 3", 1, 4)]),
    ],
    matches: [8, 4, 4, 4, 7],
  },
  {
    name: "Copa do Brasil 2026",
    teams: 126,
    stages: [
      knockout("Phase 1", [seeds(99)], { survivors: 14, draw: "POTS" }),
      knockout("Phase 2", [seeds(25, 98), places("Phase 1", 1, 14)], { survivors: 44 }),
      knockout("Phases 3 and 4", [seeds(21, 24), places("Phase 2", 1, 44)], { survivors: 12 }),
      knockout("Phases 5 to 9", [seeds(1, 20), places("Phases 3 and 4", 1, 12)], {
        ...twoLegs,
        finalTie: { type: "SINGLE" },
      }),
    ],
    matches: [14, 44, 36, 31],
  },
  {
    name: "Scottish Premiership 2025/26",
    teams: 12,
    stages: [
      league("First 33 matches", [seeds(1)], 1, { legs: 3 }),
      league("Bottom six", [places("First 33 matches", 7, 12)], 1, { carryOver: "ALL" }),
      league("Top six", [places("First 33 matches", 1, 6)], 1, { carryOver: "ALL" }),
    ],
    matches: [198, 15, 15],
  },
  {
    name: "Scottish League Cup 2025/26",
    teams: 45,
    stages: [
      league("Group stage", [seeds(6)], 8, { draw: "POTS" }),
      knockout("Knockout", [seeds(1, 5), places("Group stage", 1, 1), best("Group stage", 2, 3)]),
    ],
    matches: [80, 15],
  },
  {
    name: "World Curling Championships",
    teams: 18,
    stages: [
      league("Round robin", [seeds(1)], 2),
      knockout("Play-offs", [places("Round robin", 1, 3)], { thirdPlaceMatch: true }),
    ],
    matches: [72, 6],
  },
];

describe("shapes of real competitions", () => {
  it.each(SHAPES)("$name can be built, with the right number of matches", (shape) => {
    const check = checkDesign({ stages: shape.stages, drawSeed: 1 }, shape.teams);
    expect(check.problems).toEqual([]);
    expect(check.stages.map((s) => s.matches)).toEqual(shape.matches);
  });
});
