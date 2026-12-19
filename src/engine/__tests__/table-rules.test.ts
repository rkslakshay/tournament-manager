import { describe, expect, it } from "vitest";
import { createMatch } from "../match";
import { computeStandings, isNarrow } from "../standings";
import { DEFAULT_STANDINGS_CONFIG, type Match, type Team, type Tiebreaker } from "../types";

const teams: Team[] = ["a", "b", "c", "d"].map((id, i) => ({ id, name: id, seed: i + 1 }));

const played = (
  home: string,
  away: string,
  score: [number, number],
  more: Partial<Match> = {},
) => ({
  ...createMatch({
    id: `${home}${away}`,
    stageId: "s",
    round: 1,
    position: 1,
    homeTeamId: home,
    awayTeamId: away,
  }),
  status: "FINISHED" as const,
  homeScore: score[0],
  awayScore: score[1],
  winnerTeamId: score[0] > score[1] ? home : score[1] > score[0] ? away : null,
  ...more,
});

const order = (matches: Match[], tiebreakers: Tiebreaker[]) =>
  computeStandings(teams, matches, { ...DEFAULT_STANDINGS_CONFIG, tiebreakers }).map(
    (r) => r.teamId,
  );
const games = (...list: Array<[number, number]>) => list.map(([home, away]) => ({ home, away }));

describe("narrow wins", () => {
  const volleyball = { ...DEFAULT_STANDINGS_CONFIG, pointsForNarrowWin: 2, pointsForNarrowLoss: 1 };

  it("splits the points of a five-set match, as in volleyball", () => {
    const close = played("a", "b", [3, 2], {
      games: games([25, 20], [20, 25], [25, 20], [20, 25], [15, 13]),
    });
    const clear = played("c", "d", [3, 1], { games: games([25, 1], [1, 25], [25, 1], [25, 1]) });
    const points = Object.fromEntries(
      computeStandings(teams, [close, clear], volleyball).map((r) => [r.teamId, r.points]),
    );
    expect(points).toEqual({ a: 2, b: 1, c: 3, d: 0 });
  });

  it("gives the shootout winner a win although the score is level, as in ice hockey", () => {
    const shootout = played("a", "b", [2, 2], { winnerTeamId: "b", decidedBy: "PENALTIES" });
    expect(isNarrow(shootout)).toBe(true);
    const rows = computeStandings(teams, [shootout], volleyball);
    expect(rows.find((r) => r.teamId === "b")).toMatchObject({ won: 1, drawn: 0, points: 2 });
    expect(rows.find((r) => r.teamId === "a")).toMatchObject({ lost: 1, drawn: 0, points: 1 });
  });

  it("changes nothing unless the tournament asks for it", () => {
    const overtime = played("a", "b", [3, 2], { decidedBy: "EXTRA_TIME" });
    expect(computeStandings(teams, [overtime], DEFAULT_STANDINGS_CONFIG)[0]?.points).toBe(3);
    expect(isNarrow(played("a", "b", [1, 0]))).toBe(false);
  });
});

describe("further tiebreakers", () => {
  it("compares ratios, where conceding nothing is best", () => {
    const matches = [played("a", "b", [10, 5]), played("c", "d", [3, 0])];
    expect(order(matches, ["goalDifference"])).toEqual(["a", "c", "d", "b"]);
    expect(order(matches, ["goalRatio"])).toEqual(["c", "a", "b", "d"]);
  });

  it("compares points inside games", () => {
    const matches = [
      played("a", "b", [2, 0], { games: games([21, 19], [21, 19]) }),
      played("c", "d", [2, 0], { games: games([21, 5], [21, 5]) }),
    ];
    expect(order(matches, ["goalDifference", "gamePointDifference"])).toEqual(["c", "a", "b", "d"]);
    expect(order(matches, ["goalDifference", "gamePointRatio"])).toEqual(["c", "a", "b", "d"]);
  });

  it("counts away goals and away wins", () => {
    const matches = [played("a", "b", [0, 2]), played("c", "d", [4, 0]), played("d", "a", [0, 1])];
    expect(order(matches, ["awayGoals"])).toEqual(["b", "a", "c", "d"]);
    expect(order(matches, ["awayWins"])).toEqual(["a", "b", "c", "d"]);
  });

  it("prefers the team whose opponents did better", () => {
    const matches = [played("a", "c", [1, 0]), played("b", "d", [1, 0]), played("d", "c", [1, 0])];
    expect(order(matches, ["points", "opponentsPoints"]).indexOf("b")).toBeLessThan(
      order(matches, ["points", "opponentsPoints"]).indexOf("a"),
    );
  });
});
