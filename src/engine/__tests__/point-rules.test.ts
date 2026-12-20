import { describe, expect, it } from "vitest";
import { computeStandings } from "../standings";
import { DEFAULT_STANDINGS_CONFIG, type Match, type StandingsConfig } from "../types";
import { makeTeams, played } from "./helpers";

// Six Nations: 4 for a win, 2 for a draw, 1 for four tries (by hand), 1 for losing by 7 or fewer.
const RUGBY: StandingsConfig = {
  ...DEFAULT_STANDINGS_CONFIG,
  pointsForWin: 4,
  pointsForDraw: 2,
  bonus: { manual: 1, lossWithin: { margin: 7, points: 1 } },
};
const tries = (match: Match, home: number, away: number): Match => ({
  ...match,
  details: { bonus: { home, away } },
});
const points = (matches: Match[], config = RUGBY) =>
  Object.fromEntries(
    computeStandings(makeTeams("a", "b"), matches, config).map((r) => [
      r.teamId,
      [r.points, r.bonus],
    ]),
  );

describe("bonus points", () => {
  it("adds points awarded by hand and for a close defeat", () => {
    expect(points([tries(played("a", "b", 27, 20), 1, 1)])).toEqual({ a: [5, 1], b: [2, 2] });
  });

  it("stops at the margin", () => {
    expect(points([played("a", "b", 28, 20)])).toEqual({ a: [4, 0], b: [0, 0] });
  });

  it("gives no losing bonus for a draw, but keeps the one for tries", () => {
    expect(points([tries(played("a", "b", 20, 20), 1, 0)])).toEqual({ a: [3, 1], b: [2, 0] });
  });

  it("gives none for a walkover", () => {
    const walkover = { ...tries(played("a", "b", 3, 0), 1, 1), decidedBy: "WALKOVER" };
    expect(points([walkover])).toEqual({ a: [4, 0], b: [0, 0] });
  });

  it("can reward a big win", () => {
    const config = { ...RUGBY, bonus: { manual: 0, winBy: { margin: 15, points: 1 } } };
    expect(points([played("a", "b", 30, 15)], config)).toEqual({ a: [5, 1], b: [0, 0] });
    expect(points([played("a", "b", 30, 16)], config)).toEqual({ a: [4, 0], b: [0, 0] });
  });
});

describe("adjustments", () => {
  const league = (adjustments: Array<{ points: number; reason: string; stage: string | null }>) =>
    computeStandings(
      makeTeams("a", "b").map((t) => (t.id === "a" ? { ...t, adjustments } : t)),
      [played("a", "b", 2, 0)],
      DEFAULT_STANDINGS_CONFIG,
    );

  it("takes points away and can change the order", () => {
    const table = league([{ points: -4, reason: "Ineligible player", stage: null }]);
    expect(table.map((r) => [r.teamId, r.points, r.adjustment, r.won])).toEqual([
      ["b", 0, 0, 0],
      ["a", -1, -4, 1],
    ]);
  });

  it("adds several up, and ignores those of another stage", () => {
    const table = league([
      { points: -1, reason: "", stage: null },
      { points: 0.5, reason: "", stage: null },
      { points: -9, reason: "", stage: "s2" },
    ]);
    expect(table[0]).toMatchObject({ teamId: "a", points: 2.5, adjustment: -0.5 });
  });

  it("leaves the matches between level teams alone", () => {
    // a and b are level on 3 after the deduction, and a won their match.
    const teams = makeTeams("a", "b", "c").map((t) =>
      t.id === "a" ? { ...t, adjustments: [{ points: -3, reason: "", stage: null }] } : t,
    );
    const table = computeStandings(
      teams,
      [played("a", "b", 1, 0), played("a", "c", 1, 0), played("b", "c", 5, 0)],
      DEFAULT_STANDINGS_CONFIG,
    );
    expect(table.map((r) => [r.teamId, r.points])).toEqual([
      ["a", 3],
      ["b", 3],
      ["c", 0],
    ]);
  });
});

describe("struck-out teams", () => {
  it("are listed last and their matches count for nobody", () => {
    const teams = makeTeams("a", "b", "c").map((t) => (t.id === "a" ? { ...t, voided: true } : t));
    const table = computeStandings(
      teams,
      [played("a", "b", 9, 0), played("c", "a", 4, 0), played("b", "c", 1, 1)],
      DEFAULT_STANDINGS_CONFIG,
    );
    expect(table.map((r) => [r.teamId, r.rank, r.played, r.points, r.goalDifference])).toEqual([
      ["b", 1, 1, 1, 0],
      ["c", 2, 1, 1, 0],
      ["a", 3, 0, 0, 0],
    ]);
  });
});
