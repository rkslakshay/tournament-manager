import { describe, expect, it } from "vitest";
import { checkDesign } from "@/engine/design";
import { resolveGroupRankings } from "@/engine/group-knockout";
import { propagate } from "@/engine/propagation";
import { asDesign } from "@/lib/design-edit";
import { designFromTemplate } from "@/lib/design-templates";
import { planStages } from "@/lib/plan-stages";
import { stageStory } from "@/lib/stage-flow";
import {
  parseTournamentConfig,
  standingsConfigOf,
  type TournamentConfigInput,
} from "@/lib/tournament-config";

/** Play a format to the end, home side winning, and count the matches played before and after the groups. */
function playedMatches(input: TournamentConfigInput, teamCount: number): number[] {
  const config = parseTournamentConfig(input);
  const teams = Array.from({ length: teamCount }, (_, i) => ({
    id: `t${i + 1}`,
    name: `T${i + 1}`,
    seed: i + 1,
  }));
  const { stages } = planStages(config, teams, "x-");
  const groupIds = new Set(stages.filter((s) => s.type === "GROUP").map((s) => s.id));
  const groupTeams = teams.map((t) => ({
    ...t,
    groupLabel:
      stages.find(
        (s) =>
          groupIds.has(s.id) &&
          s.matches.some((m) => m.homeTeamId === t.id || m.awayTeamId === t.id),
      )?.groupLabel ?? null,
  }));
  let matches = stages.flatMap((s) => s.matches);
  for (;;) {
    const open = new Set(matches.filter((m) => m.status === "SCHEDULED").map((m) => m.id));
    if (open.size === 0) break;
    matches = matches.map((m) =>
      open.has(m.id)
        ? { ...m, status: "FINISHED", homeScore: 1, awayScore: 0, winnerTeamId: m.homeTeamId }
        : m,
    );
    const groups = stages
      .filter((s) => groupIds.has(s.id))
      .map((s) => ({ ...s, matches: matches.filter((m) => m.stageId === s.id) }));
    matches = propagate(matches, {
      groupRankings: resolveGroupRankings(groups, groupTeams, standingsConfigOf(config)),
    }).matches;
  }
  expect(matches.every((m) => m.status === "FINISHED")).toBe(true);
  const played = matches.filter((m) => m.homeScore !== null);
  const inGroups = played.filter((m) => groupIds.has(m.stageId)).length;
  return groupIds.size > 0 ? [inGroups, played.length - inGroups] : [played.length];
}

describe("the diagram of an ordinary format", () => {
  const configs: TournamentConfigInput[] = [
    { format: "ROUND_ROBIN" },
    { format: "ROUND_ROBIN", legs: 2 },
    { format: "SINGLE_ELIM" },
    { format: "SINGLE_ELIM", thirdPlaceMatch: true },
    // The home side of the first grand final is the unbeaten team, so a second is never needed.
    { format: "DOUBLE_ELIM", grandFinalReset: false },
    ...[1, 2, 3, 4, 5, 8].flatMap((groups) =>
      [1, 2, 3, 4].map((advancePerGroup) => ({
        format: "GROUP_KNOCKOUT" as const,
        groups,
        advancePerGroup,
      })),
    ),
  ];

  it("promises exactly the matches that are played, or says what is wrong", () => {
    for (const config of configs) {
      for (let n = 2; n <= 20; n++) {
        const label = `${JSON.stringify(config)} with ${n} teams`;
        let played: number[] | null;
        try {
          played = playedMatches(config, n);
        } catch {
          played = null;
        }
        const check = checkDesign(asDesign(config, n), n);
        const shown = check.problems.length > 0 ? null : check.stages.map((s) => s.matches);
        expect(shown, label).toEqual(played);
      }
    }
  });
});

describe("the story of the newer options", () => {
  const story = (id: string, teams: number) =>
    stageStory(designFromTemplate(id, teams), teams)
      .map((s) => s.text)
      .join(" ");

  it("says how a Swiss stage with a record ends", () => {
    expect(story("swiss-record", 16)).toContain("16 teams play until 3 wins or 3 losses");
  });

  it("names divisions and gives each a winner", () => {
    const text = story("divisions", 16);
    expect(text).toContain("They are called Division 1 and Division 2");
    expect(text).toContain("Every group has its own winner");
    expect(text).not.toContain("champion");
  });

  it("explains wild cards and matches between conferences", () => {
    const text = story("conferences", 12);
    expect(text).toContain("Teams of different groups meet once");
    expect(text).toContain("The best 2 of all teams from 4th place down go on to Play-offs");
  });
});
