import { describe, expect, it } from "vitest";
import type { PublicMatch, PublicStage, PublicView } from "@/lib/public-view";
import { teamStory } from "@/lib/team-story";

const match = (id: string, fields: Partial<PublicMatch>): PublicMatch => ({
  id,
  round: 1,
  position: 1,
  bracket: null,
  homeTeamId: "me",
  awayTeamId: "you",
  homeSource: null,
  awaySource: null,
  status: "SCHEDULED",
  homeScore: null,
  awayScore: null,
  winnerTeamId: null,
  decidedBy: null,
  rule: { type: "SINGLE" },
  games: null,
  details: null,
  scheduledAt: null,
  venueId: null,
  version: 0,
  ...fields,
});
const played = (id: string, round: number, winnerTeamId: string | null, decidedBy = "REGULAR") =>
  match(id, {
    round,
    status: "FINISHED",
    homeScore: 1,
    awayScore: 1,
    winnerTeamId,
    decidedBy: decidedBy as PublicMatch["decidedBy"],
  });
const view = (...stages: PublicMatch[][]) =>
  ({
    stages: stages.map((matches, i): Partial<PublicStage> => ({
      id: `s${i}`,
      order: i,
      matches,
      standings: null,
    })),
  }) as PublicView;

describe("teamStory", () => {
  it("puts the live match first, then the soonest, then those without a time", () => {
    const { next, later } = teamStory(
      view([
        match("undated", { round: 1 }),
        match("late", { round: 2, scheduledAt: "2026-06-02T10:00:00.000Z" }),
        match("soon", { round: 3, scheduledAt: "2026-06-01T10:00:00.000Z" }),
        match("live", { round: 4, status: "LIVE" }),
        match("others", { homeTeamId: "x" }),
      ]),
      "me",
    );
    expect(next?.id).toBe("live");
    expect(later.map((m) => m.id)).toEqual(["soon", "late", "undated"]);
  });

  it("tells the latest results in order, without byes and abandoned matches", () => {
    const bye = match("bye", { status: "FINISHED", awayTeamId: null, winnerTeamId: "me" });
    const story = teamStory(
      view(
        [played("a", 1, "me"), played("b", 2, "you"), played("c", 3, null, "NO_RESULT"), bye],
        [played("final", 1, null)],
      ),
      "me",
    );
    expect(story.form).toEqual(["W", "L", "D"]);
    expect(story.record).toBe("1 won, 1 drawn, 1 lost");
    expect(story.played.map((m) => m.id)).toEqual(["final", "c", "b", "a"]);
    expect(story.next).toBeNull();
  });
});
