import { describe, expect, it } from "vitest";
import research from "../../../research/official.json";
import { checkDesign, MAX_MATCHES } from "@/engine/design";
import { planDesign, settleDesign, type DesignTeam, type PlayContext } from "@/engine/design-play";
import type { Match } from "@/engine/types";
import {
  COMPETITIONS,
  competitionById,
  competitionForm,
  customChanges,
  refitCompetition,
} from "../competitions";
import { parseTournamentConfig, standingsConfigOf } from "../tournament-config";
import { buildCreateRequest, configFromForm } from "../wizard";

const configOf = (id: string, teams?: number) =>
  parseTournamentConfig(configFromForm(competitionForm(id, teams)));

/** Play a format to the end; the team higher in the list always wins. */
function play(id: string, count: number) {
  const config = configOf(id, count);
  const teams: DesignTeam[] = Array.from({ length: count }, (_, i) => ({
    id: `t${String(i + 1).padStart(3, "0")}`,
    name: `Team ${i + 1}`,
    seed: i + 1,
    region: `Country ${i}`,
  }));
  const context: PlayContext = {
    design: config.custom!,
    teams,
    standings: standingsConfigOf(config),
  };
  let stages = planDesign(context, "x-");
  for (let step = 0; step < 60; step++) {
    const finished = stages.map((s) => ({
      ...s,
      matches: s.matches.map((m): Match => {
        if (m.status !== "SCHEDULED") return m;
        const home = (m.homeTeamId as string) < (m.awayTeamId as string);
        const winnerTeamId = home ? m.homeTeamId : m.awayTeamId;
        return {
          ...m,
          status: "FINISHED",
          homeScore: home ? 2 : 0,
          awayScore: home ? 0 : 2,
          winnerTeamId,
        };
      }),
    }));
    const settled = settleDesign(context, finished);
    stages = finished.map((s) => ({
      ...s,
      matches: settled.matches.filter((m) => m.stageId === s.id),
    }));
    if (settled.complete) return stages;
  }
  throw new Error(`${id} does not end with ${count} teams`);
}

describe("every competition", () => {
  it("has its own id, a research entry, sources and an edition", () => {
    expect(new Set(COMPETITIONS.map((c) => c.id)).size).toBe(COMPETITIONS.length);
    for (const c of COMPETITIONS) {
      expect(c.sources.length, c.id).toBeGreaterThan(0);
      for (const { url } of c.sources) expect(url, c.id).toMatch(/^https:\/\//);
      expect(c.edition, c.id).not.toBe("");
      expect(c.checkedOn, c.id).toMatch(/^2026-12-\d\d$/);
    }
  });

  for (const c of COMPETITIONS) {
    it(`${c.name}: can be created, and plays to a winner at every size`, () => {
      const form = { ...competitionForm(c.id), name: "Copy" };
      expect(buildCreateRequest(form)).toMatchObject({ ok: true });
      expect(form.teams).toBe(c.teams);

      const [min, max] = c.fits ?? [c.teams, c.teams];
      for (const teams of new Set([min, min + 1, c.teams, max - 1, max])) {
        if (teams < min || teams > max) continue;
        const { problems, stages } = checkDesign(configOf(c.id, teams).custom!, teams);
        expect(problems, `${teams} teams`).toEqual([]);
        expect(stages.reduce((sum, s) => sum + s.matches, 0)).toBeLessThanOrEqual(MAX_MATCHES);
      }
      const last = play(c.id, c.teams).at(-1)!;
      expect(last.matches.every((m) => m.status !== "SCHEDULED")).toBe(true);
    });
  }
});

describe("verification", () => {
  it("calls nothing verified that the research did not confirm", () => {
    for (const c of COMPETITIONS.filter((x) => x.status !== "PARTIAL")) {
      for (const fact of c.facts)
        expect(["CONFIRMED", "NOT_APPLICABLE"], `${c.id} ${fact.label}`).toContain(fact.state);
      expect(c.assumed, c.id).toEqual([]);
    }
  });

  it("names an unofficial source for every unofficial statement", () => {
    for (const c of COMPETITIONS) {
      if (!c.facts.some((f) => f.state === "UNOFFICIAL")) continue;
      expect(
        c.sources.some((s) => s.unofficial),
        `${c.id}: ${c.facts.filter((f) => f.state === "UNOFFICIAL").map((f) => f.label)}`,
      ).toBe(true);
    }
  });

  it("never uses a machine-collected entry", () => {
    const read = new Set(["regulations", "organiser page", "participant page", "secondary source"]);
    for (const entry of research) expect(read).toContain(entry.read);
  });

  it("says how closely Podium plays each one, apart from how well it is sourced", () => {
    for (const c of COMPETITIONS) {
      expect(["SAME", "CLOSE", "APPROXIMATE"], c.id).toContain(c.fidelity);
      // Nothing is called a copy: every one lists at least one difference.
      expect(c.differs.length, c.id).toBeGreaterThan(0);
    }
    const count = (f: string) => COMPETITIONS.filter((c) => c.fidelity === f).length;
    expect([count("SAME"), count("CLOSE"), count("APPROXIMATE")]).toEqual([18, 22, 13]);
    // Fully verified rules do not make a format exact.
    expect(competitionById("fih-hockey-world-cup")).toMatchObject({
      status: "REGULATIONS",
      fidelity: "APPROXIMATE",
    });
  });

  it("says which rules were not found instead of inventing them", () => {
    const league = competitionById("big-bash-league")!;
    expect(league.status).toBe("PARTIAL");
    expect(league.facts.filter((f) => f.state === "MISSING").map((f) => f.label)).toEqual([
      "Points",
      "Level teams",
    ]);
  });
});

describe("rules that reach the engine", () => {
  const matches = (id: string) => {
    const { teams } = competitionById(id)!;
    return checkDesign(configOf(id).custom!, teams).stages.map((s) => s.matches);
  };

  it("Premier League: 380 matches, 3-1-0, goal difference first, three go down", () => {
    const config = configOf("premier-league");
    expect(matches("premier-league")).toEqual([380]);
    expect([config.pointsForWin, config.pointsForDraw, config.pointsForLoss]).toEqual([3, 1, 0]);
    expect(config.tiebreakers.slice(0, 4)).toEqual([
      "points",
      "goalDifference",
      "goalsFor",
      "headToHead",
    ]);
    expect(config.custom?.stages[0]?.zones).toEqual([
      { name: "Relegation", first: 18, last: 20, tone: "DOWN" },
    ]);
  });

  it("IPL: 70 league matches, 14 each, five opponents twice and four once", () => {
    expect(matches("indian-premier-league")).toEqual([70, 1, 1, 1, 1]);
    expect(configOf("indian-premier-league").custom?.stages[0]).toMatchObject({
      legs: 1,
      extraMeetings: 5,
    });
  });

  it("match counts per team follow the sources", () => {
    const perTeam = (id: string) => {
      const stage = configOf(id).custom!.stages[0]!;
      const teams = competitionById(id)!.teams;
      return (teams - 1) * stage.legs + (stage.extraMeetings ?? 0);
    };
    expect(
      Object.fromEntries(
        [
          "indian-premier-league",
          "the-hundred",
          "big-bash-league",
          "pakistan-super-league",
          "a-league-men",
          "pro-kabaddi-league",
        ].map((id) => [id, perTeam(id)]),
      ),
    ).toEqual({
      "indian-premier-league": 14,
      "the-hundred": 8,
      "big-bash-league": 10,
      "pakistan-super-league": 10,
      "a-league-men": 26,
      "pro-kabaddi-league": 18,
    });
  });

  it("The Hundred: 4-2-0, net run rate, first waits in the final", () => {
    const config = configOf("the-hundred");
    // Eight matches each: everyone once, then one rival again (16.9.1).
    expect(matches("the-hundred")).toEqual([32, 1, 1]);
    expect([config.pointsForWin, config.pointsForDraw, config.overs]).toEqual([4, 2, 17]);
    expect(config.tiebreakers.slice(0, 3)).toEqual(["points", "netRunRate", "headToHead"]);
    expect(config.custom?.stages[2]?.entries).toEqual([
      { from: "PLACES", stage: "s1", first: 1, last: 1 },
      { from: "PLACES", stage: "s2", first: 1, last: 1 },
    ]);
  });

  it("multi-stage competitions have the published number of matches", () => {
    expect(matches("icc-t20-world-cup")).toEqual([40, 12, 3]);
    expect(matches("icc-cricket-world-cup")).toEqual([3, 30, 21, 3]);
    expect(matches("fifa-world-cup").reduce((a, b) => a + b)).toBe(104);
    expect(matches("rugby-world-cup")).toEqual([36, 16]);
    expect(
      matches("pro-kabaddi-league")
        .slice(1)
        .reduce((a, b) => a + b),
    ).toBe(9);
    expect(matches("fih-hockey-world-cup")).toEqual([12, 12, 6, 6, 4]);
    expect(matches("mlb-postseason").reduce((a, b) => a + b)).toBe(11);
  });

  it("MLB: the winner of 4 v 5 meets seed 1, and of 3 v 6 seed 2", () => {
    const division = play("mlb-postseason", 12).find((s) => s.specId === "s5")!;
    expect(division.matches.map((m) => [m.homeTeamId, m.awayTeamId])).toEqual([
      ["t001", "t004"],
      ["t002", "t003"],
    ]);
  });

  it("AFL finals: the lower-placed wildcard winner plays 5th", () => {
    const elimination = play("afl-finals", 10).find((s) => s.specId === "s3")!;
    expect(elimination.matches.map((m) => [m.homeTeamId, m.awayTeamId])).toEqual([
      ["t005", "t008"],
      ["t006", "t007"],
    ]);
  });
});

describe("changes by the organizer", () => {
  it("are none for an untouched format, also at another size", () => {
    for (const { id, teams, fits } of COMPETITIONS) {
      expect(customChanges(configOf(id), teams), id).toEqual([]);
      if (!fits) continue;
      expect(customChanges(configOf(id, fits[0]), fits[0]), id).toEqual(
        fits[0] === teams ? [] : [`${fits[0]} teams instead of ${teams}`],
      );
    }
  });

  it("are listed in words, and kept", () => {
    const form = competitionForm("indian-premier-league", 8);
    form.pointsForWin = 3;
    form.custom!.stages[0]!.legs = 2;
    form.custom!.stages.pop();
    expect(customChanges(parseTournamentConfig(configFromForm(form)), 8)).toEqual([
      "8 teams instead of 10",
      "League: other how often teams meet",
      "Without the stage Final",
      "Points: 3 / 1 / 0 instead of 2 / 1 / 0",
    ]);
  });

  it("stay when the number of teams changes", () => {
    const { custom } = competitionForm("premier-league");
    expect(refitCompetition("premier-league", custom!, 10)?.stages[0]?.zones[0]).toMatchObject({
      first: 9,
      last: 10,
    });
    custom!.stages[0]!.legs = 1;
    expect(refitCompetition("premier-league", custom!, 10)).toBeNull();
  });
});
