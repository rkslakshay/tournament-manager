import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COMPETITIONS, competitionForm } from "@/lib/competitions";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import { buildCreateRequest, type WizardForm } from "@/lib/wizard";
import { getPublicView } from "@/server/services/public-view";
import { recordResult } from "@/server/services/results";
import { startTournament } from "@/server/services/start-tournament";
import { addTeams } from "@/server/services/teams";
import { changeFormat, createTournament } from "@/server/services/tournaments";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

/** As the pages do it: the form becomes a request, which the server checks and stores. */
async function create(form: WizardForm, teams: number) {
  const request = buildCreateRequest({ ...form, name: "Import" });
  if (!request.ok) throw new Error(JSON.stringify(request.errors));
  const { tournament, slug } = await createTournament(t.db, request.body);
  await addTeams(
    t.db,
    tournament.id,
    Array.from({ length: teams }, (_, i) => ({ name: `Team ${i + 1}` })),
  );
  return { id: tournament.id, slug };
}

const seedOf = (view: PublicView, id: string | null) =>
  view.teams.find((x) => x.id === id)?.seed ?? 999;

/** The team higher in the list wins every match, with overs where the sport has them. */
async function playOut(id: string, slug: string): Promise<PublicView> {
  for (;;) {
    const view = await getPublicView(t.db, slug);
    const open = view.stages.flatMap((s) => s.matches).filter((m) => m.status === "SCHEDULED");
    if (open.length === 0) return view;
    for (const m of open) await recordResult(t.db, id, m.id, result(view, m));
  }
}

function result(view: PublicView, m: PublicMatch) {
  const homeWins = seedOf(view, m.homeTeamId) < seedOf(view, m.awayTeamId);
  const { overs } = view.tournament.rules;
  const batted = { balls: (overs ?? 0) * 6, allOut: false };
  return {
    homeScore: homeWins ? 160 : 120,
    awayScore: homeWins ? 120 : 160,
    ...(overs && { innings: { quota: batted.balls, home: batted, away: batted } }),
  };
}

describe("importing a real competition", () => {
  it("cricket, The Hundred: 4 points a win, run rates, first waits in the final", async () => {
    const { id, slug } = await create(competitionForm("the-hundred"), 8);
    await startTournament(t.db, id);
    const view = await playOut(id, slug);
    const [league, eliminator, final] = view.stages;
    expect(league?.matches).toHaveLength(32);
    expect(league?.standings?.[0]).toMatchObject({ points: 32, played: 8 });
    expect(league?.standings?.[0]?.netRunRate).toBeGreaterThan(0);
    const names = (m?: PublicMatch) => [seedOf(view, m!.homeTeamId), seedOf(view, m!.awayTeamId)];
    expect(names(eliminator?.matches[0])).toEqual([2, 3]);
    expect(names(final?.matches[0])).toEqual([1, 2]);
    expect(seedOf(view, view.championTeamId)).toBe(1);
    expect(view.tournament.basis).toMatchObject({ competition: "the-hundred", changes: [] });
  });

  it("football, Premier League with 6 teams: relegation and points follow the import", async () => {
    const { id, slug } = await create(competitionForm("premier-league", 6), 6);
    await startTournament(t.db, id);
    const view = await playOut(id, slug);
    expect(view.stages[0]?.matches).toHaveLength(30);
    expect(view.stages[0]?.standings?.map((r) => r.points)).toEqual([30, 24, 18, 12, 6, 0]);
    expect(view.tournament.rules.custom?.stages[0]?.zones[0]).toMatchObject({ first: 6, last: 6 });
    expect(view.tournament.basis?.changes).toEqual(["6 teams instead of 20"]);
  });

  it("several stages, T20 World Cup: 40, 12 and 3 matches, carried to a champion", async () => {
    const { id, slug } = await create(competitionForm("icc-t20-world-cup"), 20);
    await startTournament(t.db, id);
    const view = await playOut(id, slug);
    const played = (spec: string) =>
      view.stages.filter((s) => s.specId === spec).flatMap((s) => s.matches).length;
    expect([played("s1"), played("s2"), played("s3")]).toEqual([40, 12, 3]);
    expect(view.tournament.status).toBe("COMPLETED");
  });

  it("starts every competition at its official size", async () => {
    for (const c of COMPETITIONS) {
      const { id, slug } = await create(competitionForm(c.id), c.teams);
      await startTournament(t.db, id);
      const view = await getPublicView(t.db, slug);
      expect(view.stages.length, c.id).toBeGreaterThan(0);
      expect(view.tournament.basis?.changes, c.id).toEqual([]);
    }
  }, 120_000);
});

describe("where a format came from", () => {
  it("is filled in by the server, and survives a change of rules", async () => {
    const form = competitionForm("indian-premier-league", 8);
    form.basedOn = { ...form.basedOn!, name: "Official IPL", edition: "made up" };
    const { id, slug } = await create(form, 8);
    const basis = (await getPublicView(t.db, slug)).tournament.basis;
    // Counted before the start too, so an organizer sees it while there is time to change it.
    expect(basis).toMatchObject({
      name: "Indian Premier League",
      changes: ["8 teams instead of 10"],
    });
    expect(basis?.edition).not.toBe("made up");

    form.pointsForWin = 3;
    const request = buildCreateRequest({ ...form, name: "Import" });
    if (!request.ok) throw new Error("invalid");
    await changeFormat(t.db, id, request.body.config);
    expect((await getPublicView(t.db, slug)).tournament.basis?.changes).toEqual([
      "8 teams instead of 10",
      "Points: 3 / 1 / 0 instead of 2 / 1 / 0",
    ]);
  });

  it("must be a competition Podium knows", async () => {
    const form = competitionForm("premier-league");
    form.basedOn = { competition: "made-up", name: "x", edition: "y" };
    await expect(create(form, 4)).rejects.toThrow("Unknown competition");
  });
});
