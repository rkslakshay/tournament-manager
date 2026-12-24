import { describe, expect, it } from "vitest";
import { overviewOf } from "../dashboard";
import { podiumOf } from "../podium";
import type { PublicMatch, PublicView } from "../public-view";
import { crestOf } from "../team-crest";

const NOW = "2026-06-07T12:00:00.000Z";
let next = 0;
const match = (fields: Partial<PublicMatch>) =>
  ({
    id: `m${next++}`,
    round: 1,
    position: 1,
    bracket: null,
    homeTeamId: "a",
    awayTeamId: "b",
    homeSource: null,
    awaySource: null,
    status: "SCHEDULED",
    winnerTeamId: null,
    scheduledAt: null,
    ...fields,
  }) as PublicMatch;
const won = (homeTeamId: string, awayTeamId: string, fields: Partial<PublicMatch> = {}) =>
  match({ homeTeamId, awayTeamId, winnerTeamId: homeTeamId, status: "FINISHED", ...fields });

function view(status: string, teams: number, matches: PublicMatch[], stage = {}): PublicView {
  return {
    tournament: { slug: "x", status },
    teams: Array.from({ length: teams }, (_, i) => ({ id: `t${i}` })),
    stages: [{ id: "s", order: 1, type: "SINGLE_ELIM", standings: null, matches, ...stage }],
    championTeamId: status === "COMPLETED" ? "a" : null,
  } as unknown as PublicView;
}

describe("overviewOf", () => {
  it("says what a tournament needs before its start", () => {
    expect(overviewOf(view("DRAFT", 1, []), NOW)).toMatchObject({
      phase: "upcoming",
      task: "Add the teams",
    });
    expect(overviewOf(view("REGISTRATION", 8, []), NOW).task).toBe("Ready to start with 8 teams");
  });

  it("finds the next match, the latest result, and results that are overdue", () => {
    const early = match({ scheduledAt: "2026-06-07T09:00:00.000Z" });
    const o = overviewOf(
      view("IN_PROGRESS", 4, [
        match({}),
        match({ scheduledAt: "2026-06-08T09:00:00.000Z" }),
        early,
        match({ awayTeamId: null }),
        match({ status: "LIVE" }),
        won("a", "b", { id: "late", scheduledAt: "2026-06-07T08:00:00.000Z" }),
        won("a", "b", { id: "old", scheduledAt: "2026-06-06T08:00:00.000Z" }),
      ]),
      NOW,
    );
    expect(o).toMatchObject({ phase: "running", done: 2, total: 7 });
    expect(o.next).toBe(early);
    expect(o.latest?.id).toBe("late");
    expect(o.live).toHaveLength(1);
    expect(o.task).toBe("1 match has passed the start time without a result");
  });

  it("asks for nothing once it is over", () => {
    expect(overviewOf(view("COMPLETED", 2, [won("a", "b")]), NOW)).toMatchObject({
      phase: "finished",
      task: null,
      next: null,
    });
  });
});

describe("podiumOf", () => {
  it("is empty without a champion", () => {
    expect(podiumOf(view("IN_PROGRESS", 4, [won("a", "b")]))).toEqual([]);
  });

  it("reads a cup from its final, and third place only if it was played for", () => {
    const final = won("a", "b", { round: 2 });
    expect(podiumOf(view("COMPLETED", 4, [final]))).toEqual(["a", "b"]);
    const third = won("c", "d", { round: 2, position: 2 });
    expect(podiumOf(view("COMPLETED", 4, [final, third]))).toEqual(["a", "b", "c"]);
  });

  it("reads a league from its table", () => {
    const standings = ["a", "b", "c", "d"].map((teamId) => ({ teamId }));
    expect(
      podiumOf(view("COMPLETED", 4, [won("a", "b")], { type: "ROUND_ROBIN", standings })),
    ).toEqual(["a", "b", "c"]);
  });

  it("reads third of a double elimination from the last match of the losers' side", () => {
    const matches = [
      won("b", "d", { bracket: "LOSERS", round: 1 }),
      won("b", "c", { bracket: "LOSERS", round: 2 }),
      won("a", "b", { bracket: "GRAND_FINAL", round: 1 }),
      // The deciding second final was not needed.
      match({ bracket: "GRAND_FINAL", round: 2, homeTeamId: null, awayTeamId: null }),
    ];
    expect(podiumOf(view("COMPLETED", 4, matches, { type: "DOUBLE_ELIM" }))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});

describe("crestOf", () => {
  it("gives a team the same crest every time, in the colour it is named after", () => {
    expect(crestOf("Red Lions")).toEqual(crestOf("Red Lions"));
    expect(crestOf("Red Lions").letters).toBe("RL");
    expect(crestOf("Red Lions").colour).not.toBe(crestOf("Blue Sharks").colour);
    expect(crestOf("Redbridge").colour).not.toBe(crestOf("Red Lions").colour);
  });
});
