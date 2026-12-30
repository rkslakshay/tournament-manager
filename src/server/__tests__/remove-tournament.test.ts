import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DELETE as remove, GET as getView } from "@/app/api/t/[slug]/route";
import { GET as eventsRoute } from "@/app/api/t/[slug]/events/route";
import { GET as checkLink, PUT as activate } from "@/app/api/t/[slug]/admin-link/route";
import { PUT as putResult } from "@/app/api/t/[slug]/matches/[matchId]/result/route";
import { ctx, request, useApiTestDb } from "@/server/api/__tests__/api-test-utils";
import { eventHub } from "@/server/events";
import { recordResult } from "@/server/services/results";
import { scheduleTournament } from "@/server/services/schedule";
import {
  activateAdminLink,
  prepareAdminLink,
  removeTournament,
} from "@/server/services/tournaments";
import { makeTournament } from "./fixtures";
import type { TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await useApiTestDb();
});
afterAll(async () => t.cleanup());

const NAME = "Fixture Cup";

/** A tournament with rows in every table that belongs to it. */
async function full() {
  const made = await makeTournament(
    t.db,
    { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 1 },
    6,
  );
  await scheduleTournament(t.db, made.id, {
    venues: ["Court 1", "Court 2"],
    startTime: "2027-01-10T10:00:00Z",
    slotMinutes: 30,
    minRestSlots: 0,
  });
  const match = await t.db.match.findFirstOrThrow({
    where: { stage: { tournamentId: made.id }, status: "SCHEDULED" },
  });
  await recordResult(t.db, made.id, match.id, { homeScore: 2, awayScore: 1 });
  return { ...made, matchId: match.id };
}

/** Rows per table, of everything in the database. */
async function rows() {
  const { tournament, team, stage, match, venue, change } = t.db;
  const [tournaments, teams, stages, matches, venues, changes] = await Promise.all([
    tournament.count(),
    team.count(),
    stage.count(),
    match.count(),
    venue.count(),
    change.count(),
  ]);
  return { tournaments, teams, stages, matches, venues, changes };
}

const del = (slug: string, token: string | undefined, body: unknown = { name: NAME }) =>
  remove(request("DELETE", { token, body }), ctx({ slug }));

describe("DELETE /api/t/:slug", () => {
  it("removes a tournament with everything in it, and nothing else", async () => {
    const other = await full();
    const before = await rows();
    const otherView = await (await getView(request("GET"), ctx({ slug: other.slug }))).text();
    const { slug, adminToken, matchId } = await full();
    expect((await getView(request("GET"), ctx({ slug }))).status).toBe(200);

    expect((await del(slug, adminToken)).status).toBe(204);

    expect(await rows()).toEqual(before);
    expect(Object.values(before).every((n) => n > 0)).toBe(true);
    expect(await (await getView(request("GET"), ctx({ slug: other.slug }))).text()).toBe(otherView);

    const gone = await getView(request("GET"), ctx({ slug }));
    expect(gone.status).toBe(404);
    expect(gone.headers.get("cache-control")).toBe("no-store");
    expect((await eventsRoute(request("GET"), ctx({ slug }))).status).toBe(404);
    // The admin link opens nothing any more, and asking twice does no harm.
    expect((await checkLink(request("GET", { token: adminToken }), ctx({ slug }))).status).toBe(
      404,
    );
    const result = request("PUT", { token: adminToken, body: { homeScore: 1, awayScore: 0 } });
    expect((await putResult(result, ctx({ slug, matchId }))).status).toBe(404);
    expect((await activate(request("PUT", { token: adminToken }), ctx({ slug }))).status).toBe(404);
    expect((await del(slug, adminToken)).status).toBe(404);
    expect(await rows()).toEqual(before);
  });

  it("needs the admin code of this tournament and its name", async () => {
    const { slug, adminToken } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3);
    const other = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    const before = await rows();
    for (const token of [undefined, "", "wrong", other.adminToken])
      expect((await del(slug, token)).status).toBe(401);
    for (const body of [{}, { name: "" }, { name: "fixture cup" }, { name: 1 }, [], null])
      expect((await del(slug, adminToken, body)).status).toBe(400);
    expect(await rows()).toEqual(before);
    // A page shows several spaces as one, so that is what people type.
    expect((await del(slug, adminToken, { name: " Fixture  Cup " })).status).toBe(204);
  });

  it("ends the live connections of the tournament", async () => {
    const { slug, adminToken } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    const reader = (await eventsRoute(request("GET"), ctx({ slug }))).body!.getReader();
    await reader.read();
    await del(slug, adminToken);
    const { value } = await reader.read();
    expect(new TextDecoder().decode(value)).toContain("event: tournament_removed");
    expect((await reader.read()).done).toBe(true);
    expect(eventHub.subscriberCount(slug)).toBe(0);
  });

  it("is refused when the link was replaced in the meantime", async () => {
    const { id, slug, adminToken } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
    await activateAdminLink(t.db, slug, await prepareAdminLink(t.db, id));
    // Past the first check already, as a request that waited for its turn would be.
    await expect(
      removeTournament(t.db, id, { name: NAME, token: adminToken }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(await t.db.team.count({ where: { tournamentId: id } })).toBe(2);
  });

  it("leaves nothing behind when it races with other changes", async () => {
    for (let i = 0; i < 10; i++) {
      const { id, slug, adminToken } = await makeTournament(t.db, { format: "SWISS" }, 4);
      const before = await t.db.match.findMany({ where: { stage: { tournamentId: id } } });
      const results = await Promise.allSettled([
        ...before.map((m) => recordResult(t.db, id, m.id, { homeScore: 1, awayScore: 0 })),
        removeTournament(t.db, id, { name: NAME, token: adminToken }),
        removeTournament(t.db, id, { name: NAME, token: adminToken }),
      ]);
      const refused = results.flatMap((r) => (r.status === "rejected" ? [r.reason.code] : []));
      expect(new Set(refused)).toEqual(new Set(["NOT_FOUND"]));
      expect(await t.db.tournament.count({ where: { slug } })).toBe(0);
      expect(await t.db.team.count({ where: { tournamentId: id } })).toBe(0);
      expect(await t.db.match.count({ where: { id: { startsWith: id } } })).toBe(0);
      expect(await t.db.change.count({ where: { tournamentId: id } })).toBe(0);
    }
  });
});
