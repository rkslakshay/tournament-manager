import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkDesign, MAX_MATCHES } from "@/engine/design";
import { asDesign } from "@/lib/design-edit";
import { newStage } from "@/lib/design-schema";
import { planStages } from "@/lib/plan-stages";
import type { Match } from "@/engine/types";
import {
  MAX_TEAMS,
  parseTournamentConfig,
  type TournamentConfigInput,
} from "@/lib/tournament-config";

const teams = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i + 1}`, name: `T${i + 1}`, seed: i + 1 }));
const plan = (config: TournamentConfigInput, n: number) =>
  planStages(parseTournamentConfig(config), teams(n), "");
const hasBye = (m: Match) => m.homeSource?.type === "bye" || m.awaySource?.type === "bye";
/** Matches that are really played, without the byes a bracket has rows for. */
const played = (config: TournamentConfigInput, n: number) =>
  plan(config, n).stages.flatMap((s) => s.matches.filter((m) => !hasBye(m))).length;
const counted = (config: TournamentConfigInput, n: number) =>
  checkDesign(asDesign(config, n), n).stages.reduce((sum, s) => sum + s.matches, 0);

describe("the most matches a tournament can have", () => {
  const league = (legs: 1 | 2): TournamentConfigInput => ({ format: "ROUND_ROBIN", legs });
  const grouped = (groups: number, legs: 1 | 2): TournamentConfigInput => ({
    format: "GROUP_KNOCKOUT",
    groups,
    legs,
    advancePerGroup: 2,
  });
  const customLeague = (legs: number): TournamentConfigInput => ({
    format: "CUSTOM",
    custom: {
      drawSeed: 1,
      stages: [
        newStage("s1", {
          name: "League",
          kind: "LEAGUE",
          legs,
          entries: [{ from: "SEEDS", first: 1, last: null }],
        }),
      ],
    },
  });

  it.each([
    ["a league", league(1), 55, 1485, 1540],
    ["a league over two legs", league(2), 39, 1482, 1560],
    ["one group and a final", grouped(1, 1), 55, 1486, 1541],
    ["two groups over two legs", grouped(2, 2), 55, 1461, 1515],
    ["a custom league", customLeague(1), 55, 1485, 1540],
    ["a custom league over four legs", customLeague(4), 27, 1404, 1512],
  ])("is the same for %s", (_, config, largest, matches, next) => {
    expect(played(config, largest)).toBe(matches);
    expect(() => plan(config, largest + 1)).toThrow(
      `This makes ${next} matches. The limit is ${MAX_MATCHES}`,
    );
  });

  it("counts every round of a Swiss event, although only the first is paired at the start", () => {
    const swiss = (swissRounds: number): TournamentConfigInput => ({
      format: "SWISS",
      swissRounds,
    });
    expect(counted(swiss(25), 120)).toBe(MAX_MATCHES);
    expect(played(swiss(25), 120)).toBe(60);
    expect(() => plan(swiss(26), 120)).toThrow("This makes 1560 matches");
  });

  it("allows the most teams in knockouts, usual Swiss events and small groups", () => {
    expect(played({ format: "SINGLE_ELIM", thirdPlaceMatch: true }, MAX_TEAMS)).toBe(128);
    expect(played({ format: "DOUBLE_ELIM" }, MAX_TEAMS)).toBe(255);
    expect(counted({ format: "SWISS" }, MAX_TEAMS)).toBe(448);
    expect(played(grouped(8, 1), MAX_TEAMS)).toBe(975);
    expect(played(grouped(16, 2), MAX_TEAMS)).toBe(927);
  });

  // Not for double elimination, or a third place among three: some of their rows have no opponent.
  it("counts exactly the matches that are generated", () => {
    const config = fc.oneof(
      fc.record({ format: fc.constant("ROUND_ROBIN" as const), legs: fc.constantFrom(1, 2) }),
      fc.record({ format: fc.constant("SINGLE_ELIM" as const), thirdPlaceMatch: fc.boolean() }),
      fc.record({
        format: fc.constant("GROUP_KNOCKOUT" as const),
        groups: fc.integer({ min: 2, max: 6 }),
        advancePerGroup: fc.integer({ min: 2, max: 3 }),
        legs: fc.constantFrom(1, 2),
        thirdPlaceMatch: fc.boolean(),
      }),
    );
    fc.assert(
      fc.property(config, fc.integer({ min: 18, max: 39 }), (c, n) => {
        expect(played(c as TournamentConfigInput, n)).toBe(counted(c as TournamentConfigInput, n));
      }),
    );
  });
});
