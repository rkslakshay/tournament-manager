import { describe, expect, it } from "vitest";
import { decideTie } from "../tie";

const teams = { homeTeamId: "a", awayTeamId: "b" };
const g = (home: number, away: number) => ({ home, away });

describe("best-of series", () => {
  const rule = { type: "BEST_OF", games: 5 } as const;

  it("stays open until one side has won most games", () => {
    expect(decideTie(rule, { games: [g(25, 20), g(25, 22)] }, teams)).toEqual({ state: "OPEN" });
  });

  it("scores the games won", () => {
    const games = [g(25, 20), g(20, 25), g(25, 22), g(18, 25), g(13, 15)];
    expect(decideTie(rule, { games }, teams)).toEqual({
      state: "DECIDED",
      homeScore: 2,
      awayScore: 3,
      winnerTeamId: "b",
      decidedBy: "REGULAR",
    });
  });

  it("rejects level games, games after the end and shootouts", () => {
    expect(decideTie(rule, { games: [g(1, 1)] }, teams).state).toBe("INVALID");
    expect(decideTie(rule, { games: [g(1, 0), g(1, 0), g(1, 0), g(0, 1)] }, teams).state).toBe(
      "INVALID",
    );
    expect(decideTie(rule, { games: [], penaltiesWinnerId: "a" }, teams).state).toBe("INVALID");
  });
});

describe("two legs", () => {
  const rule = { type: "TWO_LEGS", awayGoals: false } as const;

  it("adds both legs up", () => {
    expect(decideTie(rule, { games: [g(0, 1)] }, teams)).toEqual({ state: "OPEN" });
    expect(decideTie(rule, { games: [g(0, 1), g(3, 1)] }, teams)).toMatchObject({
      homeScore: 3,
      awayScore: 2,
      winnerTeamId: "a",
      decidedBy: "REGULAR",
    });
    expect(decideTie(rule, { games: [g(0, 1), g(3, 1)], extraTime: true }, teams)).toMatchObject({
      decidedBy: "EXTRA_TIME",
    });
  });

  it("needs a shootout winner when level", () => {
    const games = [g(1, 2), g(1, 0)];
    expect(decideTie(rule, { games }, teams).state).toBe("INVALID");
    expect(decideTie(rule, { games, penaltiesWinnerId: "z" }, teams).state).toBe("INVALID");
    expect(decideTie(rule, { games, penaltiesWinnerId: "b" }, teams)).toMatchObject({
      winnerTeamId: "b",
      decidedBy: "PENALTIES",
    });
  });

  it("counts away goals only when the rule says so", () => {
    // First leg at b: a scores once there. Return at a: b scores nothing.
    const games = [g(1, 2), g(1, 0)];
    expect(decideTie({ type: "TWO_LEGS", awayGoals: true }, { games }, teams)).toMatchObject({
      winnerTeamId: "a",
      decidedBy: "AWAY_GOALS",
    });
  });

  it("rejects a shootout that was not needed, or three legs", () => {
    expect(
      decideTie(rule, { games: [g(2, 0), g(1, 0)], penaltiesWinnerId: "a" }, teams).state,
    ).toBe("INVALID");
    expect(decideTie(rule, { games: [g(1, 0)], penaltiesWinnerId: "a" }, teams).state).toBe(
      "INVALID",
    );
    expect(decideTie(rule, { games: [g(1, 0), g(1, 0), g(1, 0)] }, teams).state).toBe("INVALID");
  });
});
