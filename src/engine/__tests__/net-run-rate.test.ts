import { describe, expect, it } from "vitest";
import { formatOvers, inningsProblem, netRunRates, parseOvers } from "../net-run-rate";
import { computeStandings } from "../standings";
import { DEFAULT_STANDINGS_CONFIG, type Innings, type Match, type StandingsConfig } from "../types";
import { makeTeams, played } from "./helpers";

const T20: StandingsConfig = {
  ...DEFAULT_STANDINGS_CONFIG,
  pointsForWin: 2,
  overs: 20,
  tiebreakers: ["points", "wins", "netRunRate", "headToHead", "seed"],
};

/** "20" overs used, "17.3*" all out. */
const batted = (text: string) => ({
  balls: parseOvers(text.replace("*", "")) as number,
  allOut: text.endsWith("*"),
});
const match = (
  [home, away]: [string, string],
  [homeRuns, homeOvers]: [number, string],
  [awayRuns, awayOvers]: [number, string],
  more: Partial<Innings> = {},
): Match => ({
  ...played(home, away, homeRuns, awayRuns),
  decidedBy: "REGULAR",
  details: {
    innings: { quota: 120, home: batted(homeOvers), away: batted(awayOvers), ...more },
  },
});
const rate = (matches: Match[], id = "a") =>
  netRunRates(["a", "b", "c"], matches, T20).get(id) as number;

describe("overs", () => {
  it.each([
    ["20", 120],
    ["19.3", 117],
    ["0.5", 5],
    [" 7.0 ", 42],
  ])("reads %s as %i balls", (text, balls) => expect(parseOvers(text)).toBe(balls));

  it.each(["19.6", "19.10", "-1", "", "abc", "1e2", "19,3"])("refuses %s", (text) =>
    expect(parseOvers(text)).toBeNull(),
  );

  it("writes balls back the same way", () => {
    for (const text of ["20", "19.3", "0.5"])
      expect(formatOvers(parseOvers(text) as number)).toBe(text);
  });
});

describe("net run rate", () => {
  it("is runs per over scored minus runs per over conceded, over all matches", () => {
    const matches = [
      match(["a", "b"], [180, "20"], [160, "20"]),
      match(["c", "a"], [150, "20"], [151, "15"]),
    ];
    // 331 runs in 35 overs against 310 in 40: not the mean of the two matches.
    expect(rate(matches)).toBeCloseTo(331 / 35 - 310 / 40, 8);
  });

  it("uses balls, not the decimal, for part of an over", () => {
    // 17.3 overs are 17.5, never 17.3.
    expect(rate([match(["b", "a"], [140, "20"], [141, "17.3"])])).toBeCloseTo(141 / 17.5 - 7, 8);
  });

  it("charges a side that is all out its full overs", () => {
    expect(rate([match(["a", "b"], [160, "20"], [100, "14.2*"])])).toBeCloseTo(8 - 5, 8);
    expect(rate([match(["a", "b"], [160, "20"], [100, "14.2*"])], "b")).toBeCloseTo(5 - 8, 8);
    // Also the side batting first.
    expect(rate([match(["a", "b"], [100, "12*"], [101, "10"])])).toBeCloseTo(5 - 10.1, 8);
  });

  it("charges the shortened overs in a match both sides had fewer", () => {
    const short = match(["a", "b"], [60, "5*"], [61, "6"], { quota: 60 });
    expect(rate([short])).toBeCloseTo(6 - 61 / 6, 8);
  });

  it("credits the first side with target minus one off the revised overs", () => {
    // a makes 200 in 20; b needs 151 in 14 and stops at 152 after 13.
    const revised = {
      ...match(["a", "b"], [200, "20"], [152, "13"], {
        target: { chasing: "away" as const, runs: 151, balls: 84 },
      }),
      decidedBy: "REVISED_TARGET",
      winnerTeamId: "b",
    };
    expect(rate([revised])).toBeCloseTo(150 / 14 - 152 / 13, 8);
    const [top] = computeStandings(makeTeams("a", "b"), [revised], T20);
    expect(top).toMatchObject({ teamId: "b", won: 1, points: 2 });
  });

  it("charges the revised overs to a chasing side that is all out", () => {
    const revised = {
      ...match(["b", "a"], [200, "20"], [90, "9*"], {
        target: { chasing: "away" as const, runs: 151, balls: 84 },
      }),
      decidedBy: "REVISED_TARGET",
      winnerTeamId: "b",
    };
    expect(rate([revised])).toBeCloseTo(90 / 14 - 150 / 14, 8);
  });

  it("calls a match level at target minus one a tie, whatever the scores", () => {
    const tie = {
      ...match(["a", "b"], [200, "20"], [150, "14"], {
        target: { chasing: "away" as const, runs: 151, balls: 84 },
      }),
      decidedBy: "REVISED_TARGET",
      winnerTeamId: null,
    };
    const rows = computeStandings(makeTeams("a", "b"), [tie], T20);
    expect(rows.map((r) => [r.drawn, r.points])).toEqual([
      [1, 1],
      [1, 1],
    ]);
    expect(rate([tie])).toBe(0);
  });

  it("charges a forfeit to the side that gave up, and leaves the other alone", () => {
    const normal = match(["a", "b"], [160, "20"], [140, "20"]);
    const forfeit = { ...played("a", "c", 1, 0), decidedBy: "WALKOVER" };
    expect(rate([normal, forfeit])).toBe(1);
    const away = match(["c", "b"], [160, "20"], [140, "20"]);
    expect(rate([away, forfeit], "c")).toBeCloseTo(160 / 40 - 7, 8);
  });

  it("ignores matches without a result, though they earn points", () => {
    const abandoned = {
      ...match(["a", "b"], [0, "0"], [0, "0"]),
      decidedBy: "NO_RESULT",
    };
    expect(rate([abandoned])).toBe(0);
    expect(computeStandings(makeTeams("a", "b"), [abandoned], T20)[0]?.points).toBe(1);
  });

  it("takes the winner of a super over but not its runs", () => {
    const tied = { ...match(["a", "b"], [150, "20"], [150, "20"]), decidedBy: "PENALTIES" };
    const superOver = { ...tied, winnerTeamId: "b" };
    expect(rate([superOver])).toBe(0);
    expect(computeStandings(makeTeams("a", "b"), [superOver], T20)[0]?.teamId).toBe("b");
  });

  it("separates teams level on points and wins", () => {
    const matches = [
      match(["a", "b"], [150, "20"], [149, "20"]),
      match(["b", "c"], [200, "20"], [100, "15*"]),
      match(["c", "a"], [150, "20"], [148, "20"]),
    ];
    const table = computeStandings(makeTeams("a", "b", "c"), matches, T20);
    expect(table.map((r) => r.teamId)).toEqual(["b", "a", "c"]);
  });

  it("is absent from tables that are not played in overs", () => {
    const [row] = computeStandings(
      makeTeams("a", "b"),
      [played("a", "b", 1, 0)],
      DEFAULT_STANDINGS_CONFIG,
    );
    expect(row).not.toHaveProperty("netRunRate");
  });
});

describe("overs as entered", () => {
  const check = (home: [number, string], away: [number, string], more: Partial<Innings> = {}) => {
    const m = match(["a", "b"], home, away, more);
    return inningsProblem(
      m.details?.innings as Innings,
      { home: home[0], away: away[0] },
      home[0] - away[0],
    );
  };

  it("accepts ordinary matches", () => {
    expect(check([150, "20"], [151, "18.4"])).toBeNull();
    expect(check([150, "20"], [90, "12.1*"])).toBeNull();
    expect(check([150, "20"], [150, "20"])).toBeNull();
  });

  it("finds slips", () => {
    expect(check([150, "20.1"], [151, "18"])).toMatch(/more than 20 overs/);
    expect(check([150, "0"], [151, "18"])).toMatch(/Enter the overs/);
    expect(check([150, "19"], [151, "18"])).toMatch(/did not win/);
    expect(check([150, "20"], [150, "19"])).toMatch(/did not win/);
  });

  it("allows a revised match to stop early, within its own limit", () => {
    const target = { chasing: "away" as const, runs: 80, balls: 48 };
    expect(check([150, "20"], [60, "7"], { target })).toBeNull();
    expect(check([150, "20"], [60, "9"], { target })).toMatch(/more than 8 overs/);
  });
});
