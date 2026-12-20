import { describe, expect, it } from "vitest";
import { createRng } from "../random";
import { advanceSwiss, swissMatchCount, swissRoundLimit, swissStandings } from "../swiss";
import { DEFAULT_STANDINGS_CONFIG, type Match, type SwissEnding, type Team } from "../types";
import { seededTeams, withScore } from "./helpers";

const config = DEFAULT_STANDINGS_CONFIG;
const RECORD: SwissEnding = { type: "RECORD", wins: 3, losses: 3 };
const options = (rounds: number, ending?: SwissEnding) => ({
  rounds,
  ending,
  stageId: "sw",
  idPrefix: "",
});

/** Play until the stage is complete, deciding each match with `homeWins`. */
function play(teams: Team[], rounds: number, ending: SwissEnding, homeWins: () => boolean) {
  let matches: Match[] = [];
  for (let guard = 0; guard < 40; guard++) {
    const step = advanceSwiss(teams, matches, config, options(rounds, ending));
    expect(step.removed).toEqual([]);
    matches = step.matches;
    if (step.complete) return matches;
    for (const m of step.added) {
      if (m.status === "FINISHED") continue;
      matches = homeWins() ? withScore(matches, m.id, 2, 0) : withScore(matches, m.id, 0, 2);
    }
  }
  throw new Error("The stage never ended");
}

describe("a Swiss stage that ends at a record", () => {
  it.each([5, 8, 11, 16, 24])("decides all of %i teams within the limit", (n) => {
    for (let seed = 1; seed <= 8; seed++) {
      const random = createRng(seed);
      const matches = play(seededTeams(n), 99, RECORD, () => random() < 0.6);
      const rows = swissStandings(seededTeams(n), matches, config, RECORD);
      for (const row of rows) {
        expect(row.won).toBeLessThanOrEqual(3);
        expect(row.lost).toBeLessThanOrEqual(3);
      }
      // At most one team is left without a record, when nobody is left to play it.
      expect(rows.filter((r) => r.won < 3 && r.lost < 3).length).toBeLessThanOrEqual(1);
      expect(Math.max(...matches.map((m) => m.round))).toBeLessThanOrEqual(5);
    }
  });

  it("sends 8 of 16 through in about 33 matches, as in esports", () => {
    const matches = play(seededTeams(16), 99, RECORD, () => true);
    const rows = swissStandings(seededTeams(16), matches, config, RECORD);
    // Avoiding a rematch can pair two records, which adds or saves a match.
    expect(Math.abs(matches.length - 33)).toBeLessThanOrEqual(2);
    expect(swissMatchCount(16, 99, RECORD)).toBe(33);
    expect(rows.slice(0, 8).every((r) => r.won === 3)).toBe(true);
    expect(rows.map((r) => `${r.won}-${r.lost}`).slice(0, 3)).toEqual(["3-0", "3-0", "3-1"]);
    expect(swissRoundLimit(99, RECORD)).toBe(5);
  });

  it("pairs again when a correction changes who should still be playing", () => {
    const teams = seededTeams(16);
    let matches = play(teams, 99, RECORD, () => true);
    const unbeaten = swissStandings(teams, matches, config, RECORD)[0]?.teamId as string;
    const third = matches.find(
      (m) => m.round === 3 && [m.homeTeamId, m.awayTeamId].includes(unbeaten),
    ) as Match;
    matches = withScore(matches, third.id, 0, 2);
    const step = advanceSwiss(teams, matches, config, options(99, RECORD));
    expect(step.removed).toEqual(matches.filter((m) => m.round >= 4));
    expect(step.added.every((m) => m.round === 4)).toBe(true);
    expect(step.added.flatMap((m) => [m.homeTeamId, m.awayTeamId])).toContain(unbeaten);
  });

  it("keeps pairings a correction does not affect", () => {
    const teams = seededTeams(16);
    let matches = play(teams, 99, RECORD, () => true);
    const first = matches[0] as Match;
    matches = withScore(matches, first.id, 5, 0);
    expect(advanceSwiss(teams, matches, config, options(99, RECORD))).toMatchObject({
      added: [],
      removed: [],
      complete: true,
    });
  });
});

describe("a Swiss stage that ends with a clear leader", () => {
  const ending: SwissEnding = { type: "CLEAR_LEADER" };

  it("stops as soon as nobody can catch up", () => {
    // Everyone else draws, so the top seed is soon out of reach.
    const teams = seededTeams(6);
    let matches: Match[] = [];
    let step = advanceSwiss(teams, matches, config, options(5, ending));
    while (!step.complete) {
      matches = step.matches;
      for (const m of step.added) {
        const home = m.homeTeamId === "s1" ? 3 : 1;
        const away = m.awayTeamId === "s1" ? 3 : 1;
        matches = withScore(matches, m.id, home, away);
      }
      step = advanceSwiss(teams, matches, config, options(5, ending));
    }
    // After 4 of 5 rounds: 12 points against at most 3 + 3.
    expect(Math.max(...step.matches.map((m) => m.round))).toBeLessThan(5);
    expect(swissStandings(teams, step.matches, config)[0]).toMatchObject({ teamId: "s1" });
  });

  it("goes on when a correction lets others catch up again", () => {
    const teams = seededTeams(4);
    // One round of 1: 3 points against 1 with nothing left is clear; with 3 rounds it is not.
    let matches = advanceSwiss(teams, [], config, options(3, ending)).matches;
    for (const m of matches) matches = withScore(matches, m.id, 1, 0);
    expect(advanceSwiss(teams, matches, config, options(1, ending)).complete).toBe(true);
    const step = advanceSwiss(teams, matches, config, options(3, ending));
    expect(step.complete).toBe(false);
    expect(step.added).toHaveLength(2);
  });

  it("plays every round when it stays close", () => {
    const random = createRng(3);
    const matches = play(seededTeams(8), 3, ending, () => random() < 0.5);
    expect(Math.max(...matches.map((m) => m.round))).toBeLessThanOrEqual(3);
  });
});

it("counts a deduction in a Swiss table without hurting the opponents", () => {
  const teams = seededTeams(2).map((t) =>
    t.id === "s1" ? { ...t, adjustments: [{ points: -4, reason: "", stage: null }] } : t,
  );
  const { matches } = advanceSwiss(teams, [], config, options(1));
  const [only] = matches as [Match];
  const beatS2 = only.homeTeamId === "s1" ? [1, 0] : [0, 1];
  const rows = swissStandings(
    teams,
    withScore(matches, only.id, beatS2[0] as number, beatS2[1] as number),
    config,
  );
  expect(rows.map((r) => [r.teamId, r.points, r.buchholz])).toEqual([
    ["s2", 0, 3],
    ["s1", -1, 0],
  ]);
});
