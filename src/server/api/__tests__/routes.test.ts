import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createTournamentRoute } from "@/app/api/tournaments/route";
import { DELETE as removeRoute, GET as getViewRoute } from "@/app/api/t/[slug]/route";
import { POST as addTeamsRoute } from "@/app/api/t/[slug]/teams/route";
import {
  DELETE as removeTeamRoute,
  PATCH as renameTeamRoute,
} from "@/app/api/t/[slug]/teams/[teamId]/route";
import { PUT as withdrawnRoute } from "@/app/api/t/[slug]/teams/[teamId]/withdrawn/route";
import { PUT as reorderRoute } from "@/app/api/t/[slug]/teams/order/route";
import { PUT as formatRoute } from "@/app/api/t/[slug]/format/route";
import { POST as startRoute } from "@/app/api/t/[slug]/start/route";
import { PUT as resultRoute } from "@/app/api/t/[slug]/matches/[matchId]/result/route";
import { POST as scheduleRoute } from "@/app/api/t/[slug]/schedule/route";
import { PUT as forfeitRoute } from "@/app/api/t/[slug]/matches/[matchId]/forfeit/route";
import { POST as clearRoute } from "@/app/api/t/[slug]/matches/[matchId]/clear/route";
import {
  GET as checkLinkRoute,
  POST as prepareLinkRoute,
  PUT as activateLinkRoute,
} from "@/app/api/t/[slug]/admin-link/route";
import { GET as historyRoute } from "@/app/api/t/[slug]/history/route";
import { PUT as adjustmentsRoute } from "@/app/api/t/[slug]/teams/[teamId]/adjustments/route";
import { GET as eventsRoute } from "@/app/api/t/[slug]/events/route";
import { GET as backupRoute } from "@/app/api/t/[slug]/backup/route";
import { GET as helpersRoute, POST as addHelperRoute } from "@/app/api/t/[slug]/helpers/route";
import { DELETE as removeHelperRoute } from "@/app/api/t/[slug]/helpers/[helperId]/route";
import {
  GET as signUpsRoute,
  PATCH as decideSignUpsRoute,
  POST as signUpRoute,
  PUT as openSignUpRoute,
} from "@/app/api/t/[slug]/sign-ups/route";
import { POST as restoreRoute } from "@/app/api/tournaments/restore/route";
import { GET as healthRoute } from "@/app/api/health/route";
import { INVITE_HEADER } from "@/lib/invite";
import { REAL_NAMES } from "@/lib/__tests__/real-names";
import { newStage } from "@/lib/design-schema";
import type { ChangeEntry } from "@/lib/changes";
import { PUT as statusRoute } from "@/app/api/t/[slug]/matches/[matchId]/status/route";
import type { PublicTeam, PublicView } from "@/lib/public-view";
import type { TestDb } from "@/server/__tests__/test-db";
import { writes } from "@/server/api/rate-limit";
import { activateAdminLink, prepareAdminLink } from "@/server/services/tournaments";
import { ctx, request, useApiTestDb } from "./api-test-utils";

/** Route files covered by this suite, relative to src/app/api. */
const TESTED_ROUTES = [
  "health/route.ts",
  "tournaments/route.ts",
  "tournaments/restore/route.ts",
  "t/[slug]/backup/route.ts",
  "t/[slug]/helpers/route.ts",
  "t/[slug]/helpers/[helperId]/route.ts",
  "t/[slug]/sign-ups/route.ts",
  "t/[slug]/route.ts",
  "t/[slug]/teams/route.ts",
  "t/[slug]/teams/[teamId]/route.ts",
  "t/[slug]/teams/[teamId]/withdrawn/route.ts",
  "t/[slug]/teams/[teamId]/adjustments/route.ts",
  "t/[slug]/history/route.ts",
  "t/[slug]/teams/order/route.ts",
  "t/[slug]/format/route.ts",
  "t/[slug]/start/route.ts",
  "t/[slug]/matches/[matchId]/result/route.ts",
  "t/[slug]/matches/[matchId]/status/route.ts",
  "t/[slug]/matches/[matchId]/forfeit/route.ts",
  "t/[slug]/matches/[matchId]/clear/route.ts",
  "t/[slug]/schedule/route.ts",
  "t/[slug]/admin-link/route.ts",
  // Covered in events-route.test.ts.
  "t/[slug]/events/route.ts",
];

let t: TestDb;
let ipCounter = 0;
/** A fresh client address per test keeps the per-client rate limits out of the way. */
let ip = "";

beforeAll(async () => {
  t = await useApiTestDb();
});
afterAll(async () => t.cleanup());
beforeEach(() => {
  ipCounter += 1;
  ip = `10.1.0.${ipCounter}`;
});

type Format = "ROUND_ROBIN" | "SINGLE_ELIM";

async function create(format: Format = "ROUND_ROBIN", extra: Record<string, unknown> = {}) {
  const res = await createTournamentRoute(
    request("POST", {
      body: { name: "API Cup", sport: "Football", config: { format, ...extra } },
      ip,
    }),
  );
  return (await res.json()) as { slug: string; adminToken: string };
}

async function withTeams(
  names: string[],
  format: Format = "ROUND_ROBIN",
  extra: Record<string, unknown> = {},
) {
  const tournament = await create(format, extra);
  const res = await addTeamsRoute(
    request("POST", { body: { names }, token: tournament.adminToken, ip }),
    ctx({ slug: tournament.slug }),
  );
  const { teams } = (await res.json()) as { teams: PublicTeam[] };
  return { ...tournament, teams };
}

async function started(
  names: string[],
  format: Format = "ROUND_ROBIN",
  extra: Record<string, unknown> = {},
) {
  const tournament = await withTeams(names, format, extra);
  const res = await startRoute(
    request("POST", { token: tournament.adminToken, ip }),
    ctx({ slug: tournament.slug }),
  );
  return { ...tournament, view: (await res.json()) as PublicView };
}

async function errorOf(res: Response): Promise<{ status: number; code: string }> {
  const body = (await res.json()) as { error: { code: string } };
  return { status: res.status, code: body.error.code };
}

describe("point adjustments and history", () => {
  it("lets only the organizer change points and read the history", async () => {
    const { slug, adminToken, teams } = await started(["Ants", "Bees"]);
    const put = (body: unknown, token?: string) =>
      adjustmentsRoute(request("PUT", { body, token, ip }), ctx({ slug, teamId: teams[0]!.id }));
    const deduction = { points: -3, reason: "Ineligible player", stage: null };
    expect((await errorOf(await put({ adjustments: [deduction] }))).status).toBe(401);
    expect((await put({ adjustments: [deduction] }, adminToken)).status).toBe(200);
    for (const wrong of [{ points: 0 }, { points: 0.25 }, { reason: " " }, { stage: "s1" }]) {
      const res = await put({ adjustments: [{ ...deduction, ...wrong }] }, adminToken);
      expect(await errorOf(res)).toEqual({ status: 400, code: "VALIDATION" });
    }

    const history = (token?: string) => historyRoute(request("GET", { token, ip }), ctx({ slug }));
    expect((await history()).status).toBe(401);
    expect((await history("wrong")).status).toBe(401);
    const res = await history(adminToken);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { changes } = (await res.json()) as { changes: ChangeEntry[] };
    expect(changes).toEqual([
      expect.objectContaining({ kind: "POINTS", teamId: teams[0]!.id, matchId: null }),
    ]);
  });
});

describe("route inventory", () => {
  it("covers every API route file", () => {
    const root = path.join(process.cwd(), "src", "app", "api");
    const found = (readdirSync(root, { recursive: true }) as string[])
      .map((f) => f.split(path.sep).join("/"))
      .filter((f) => f.endsWith("route.ts"));
    expect(found.sort()).toEqual([...TESTED_ROUTES].sort());
  });
});

describe("POST /api/tournaments", () => {
  it("creates a tournament", async () => {
    const res = await createTournamentRoute(
      request("POST", {
        body: { name: "Cup", sport: "Go", config: { format: "DOUBLE_ELIM" } },
        ip,
      }),
    );
    expect(res.status).toBe(201);
    // The answer carries the only copy of the admin code: no cache may keep it.
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      slug: expect.stringMatching(/^cup-/),
      adminToken: expect.any(String),
    });
  });

  it("rejects invalid bodies and malformed JSON", async () => {
    const bad = await createTournamentRoute(
      request("POST", { body: { name: "", sport: "Go", config: { format: "NOPE" } }, ip }),
    );
    expect(await errorOf(bad)).toEqual({ status: 400, code: "VALIDATION" });
    const malformed = await createTournamentRoute(request("POST", { rawBody: "{", ip }));
    expect(await errorOf(malformed)).toEqual({ status: 400, code: "VALIDATION" });
  });
});

describe("PUT /api/t/:slug/format", () => {
  const put = (slug: string, token: string | undefined, config: unknown) =>
    formatRoute(request("PUT", { body: { config }, token, ip }), ctx({ slug }));

  it("replaces the format for the organizer only, and checks it", async () => {
    const { slug, adminToken } = await create("ROUND_ROBIN", { editPolicy: "BLOCK_EDIT" });
    expect((await put(slug, adminToken, { format: "SWISS" })).status).toBe(200);
    const view = await (await getViewRoute(request("GET"), ctx({ slug }))).json();
    expect((view as PublicView).tournament.format).toBe("SWISS");
    const { config } = await t.db.tournament.findUniqueOrThrow({ where: { slug } });
    expect(config).toMatchObject({ editPolicy: "BLOCK_EDIT" });

    expect((await put(slug, undefined, { format: "SWISS" })).status).toBe(401);
    expect((await put(slug, adminToken, { format: "CUSTOM" })).status).toBe(400);
  });
});

describe("GET /api/t/:slug", () => {
  it("returns the public view without auth", async () => {
    const { slug, adminToken } = await withTeams(["A", "B"]);
    const res = await getViewRoute(request("GET"), ctx({ slug }));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain(adminToken);
    expect((JSON.parse(text) as PublicView).teams.map((x) => x.name)).toEqual(["A", "B"]);
  });

  it("returns 404 for unknown slugs", async () => {
    expect(await errorOf(await getViewRoute(request("GET"), ctx({ slug: "missing" })))).toEqual({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});

describe("admin authentication", () => {
  it("rejects missing and wrong tokens, and tokens for another tournament", async () => {
    const a = await create();
    const b = await create();
    const body = { names: ["X"] };
    expect(
      await errorOf(await addTeamsRoute(request("POST", { body, ip }), ctx({ slug: a.slug }))),
    ).toEqual({ status: 401, code: "UNAUTHORIZED" });
    expect(
      await errorOf(
        await addTeamsRoute(request("POST", { body, token: "nope", ip }), ctx({ slug: a.slug })),
      ),
    ).toEqual({
      status: 401,
      code: "UNAUTHORIZED",
    });
    expect(
      await errorOf(
        await addTeamsRoute(
          request("POST", { body, token: b.adminToken, ip }),
          ctx({ slug: a.slug }),
        ),
      ),
    ).toEqual({
      status: 401,
      code: "UNAUTHORIZED",
    });
    expect(
      await errorOf(
        await addTeamsRoute(
          request("POST", { body, token: a.adminToken, ip }),
          ctx({ slug: "missing" }),
        ),
      ),
    ).toEqual({
      status: 404,
      code: "NOT_FOUND",
    });
  });

  it("guards every admin route", async () => {
    const { slug, teams } = await withTeams(["A", "B"]);
    const responses = await Promise.all([
      removeTeamRoute(request("DELETE", { ip }), ctx({ slug, teamId: teams[0]!.id })),
      reorderRoute(request("PUT", { body: { teamIds: [] }, ip }), ctx({ slug })),
      startRoute(request("POST", { ip }), ctx({ slug })),
      resultRoute(
        request("PUT", { body: { homeScore: 1, awayScore: 0 }, ip }),
        ctx({ slug, matchId: "x" }),
      ),
      scheduleRoute(request("POST", { body: {}, ip }), ctx({ slug })),
      statusRoute(request("PUT", { body: { status: "LIVE" }, ip }), ctx({ slug, matchId: "x" })),
      forfeitRoute(request("PUT", { body: { teamId: "x" }, ip }), ctx({ slug, matchId: "x" })),
      clearRoute(request("POST", { body: {}, ip }), ctx({ slug, matchId: "x" })),
      renameTeamRoute(
        request("PATCH", { body: { name: "C" }, ip }),
        ctx({ slug, teamId: teams[0]!.id }),
      ),
      withdrawnRoute(
        request("PUT", { body: { withdrawn: true }, ip }),
        ctx({ slug, teamId: teams[0]!.id }),
      ),
    ]);
    expect(responses.map((r) => r.status)).toEqual(Array(10).fill(401));
  });
});

describe("POST /api/t/:slug/teams", () => {
  it("adds teams", async () => {
    const { teams } = await withTeams(["A", "B", "C"]);
    expect(teams.map((x) => [x.name, x.seed])).toEqual([
      ["A", 1],
      ["B", 2],
      ["C", 3],
    ]);
  });

  it("rejects empty lists, duplicates and changes after the start", async () => {
    const { slug, adminToken } = await withTeams(["A", "B"]);
    const add = (names: string[]) =>
      addTeamsRoute(request("POST", { body: { names }, token: adminToken, ip }), ctx({ slug }));
    expect(await errorOf(await add([]))).toEqual({ status: 400, code: "VALIDATION" });
    expect(await errorOf(await add(["a"]))).toEqual({ status: 409, code: "DUPLICATE" });
    await startRoute(request("POST", { token: adminToken, ip }), ctx({ slug }));
    expect(await errorOf(await add(["C"]))).toEqual({ status: 409, code: "INVALID_STATE" });
  });
});

describe("DELETE /api/t/:slug/teams/:teamId", () => {
  it("removes a team and reseeds", async () => {
    const { slug, adminToken, teams } = await withTeams(["A", "B", "C"]);
    const res = await removeTeamRoute(
      request("DELETE", { token: adminToken, ip }),
      ctx({ slug, teamId: teams[0]!.id }),
    );
    expect(res.status).toBe(200);
    expect(
      ((await res.json()) as { teams: PublicTeam[] }).teams.map((x) => [x.name, x.seed]),
    ).toEqual([
      ["B", 1],
      ["C", 2],
    ]);
  });

  it("returns 404 for unknown teams and 409 after the start", async () => {
    const { slug, adminToken, teams } = await withTeams(["A", "B"]);
    const remove = (teamId: string) =>
      removeTeamRoute(request("DELETE", { token: adminToken, ip }), ctx({ slug, teamId }));
    expect(await errorOf(await remove("missing"))).toEqual({ status: 404, code: "NOT_FOUND" });
    await startRoute(request("POST", { token: adminToken, ip }), ctx({ slug }));
    expect(await errorOf(await remove(teams[0]!.id))).toEqual({
      status: 409,
      code: "INVALID_STATE",
    });
  });
});

describe("PUT /api/t/:slug/teams/order", () => {
  it("reseeds teams", async () => {
    const { slug, adminToken, teams } = await withTeams(["A", "B"]);
    const res = await reorderRoute(
      request("PUT", { body: { teamIds: [teams[1]!.id, teams[0]!.id] }, token: adminToken, ip }),
      ctx({ slug }),
    );
    expect(((await res.json()) as { teams: PublicTeam[] }).teams.map((x) => x.name)).toEqual([
      "B",
      "A",
    ]);
  });

  it("rejects partial orders and bad bodies", async () => {
    const { slug, adminToken, teams } = await withTeams(["A", "B"]);
    const put = (body: unknown) =>
      reorderRoute(request("PUT", { body, token: adminToken, ip }), ctx({ slug }));
    expect(await errorOf(await put({ teamIds: [teams[0]!.id] }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    expect(await errorOf(await put({ order: "A,B" }))).toEqual({ status: 400, code: "VALIDATION" });
  });
});

describe("POST /api/t/:slug/start", () => {
  it("generates fixtures and returns the view", async () => {
    const { view } = await started(["A", "B", "C", "D"]);
    expect(view.tournament.status).toBe("IN_PROGRESS");
    expect(view.stages[0]!.matches).toHaveLength(6);
  });

  it("needs two teams and cannot run twice", async () => {
    const lonely = await withTeams(["A"]);
    expect(
      await errorOf(
        await startRoute(
          request("POST", { token: lonely.adminToken, ip }),
          ctx({ slug: lonely.slug }),
        ),
      ),
    ).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    const { slug, adminToken } = await started(["A", "B"]);
    expect(
      await errorOf(await startRoute(request("POST", { token: adminToken, ip }), ctx({ slug }))),
    ).toEqual({
      status: 409,
      code: "INVALID_STATE",
    });
  });
});

describe("PUT /api/t/:slug/matches/:matchId/result", () => {
  it("records a result and returns the updated view", async () => {
    const { slug, adminToken, view } = await started(["A", "B", "C", "D"], "SINGLE_ELIM");
    const match = view.stages[0]!.matches[0]!;
    const res = await resultRoute(
      request("PUT", { body: { homeScore: 3, awayScore: 1 }, token: adminToken, ip }),
      ctx({ slug, matchId: match.id }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { changedMatchIds: string[]; view: PublicView };
    expect(body.changedMatchIds).toHaveLength(2);
    expect(body.view.stages[0]!.matches.find((m) => m.round === 2)!.homeTeamId).toBe(
      match.homeTeamId,
    );
  });

  it("rejects bad scores, knockout draws, unknown matches and other tournaments' matches", async () => {
    const { slug, adminToken, view } = await started(["A", "B"], "SINGLE_ELIM");
    const other = await started(["C", "D"], "SINGLE_ELIM");
    const put = (matchId: string, body: unknown) =>
      resultRoute(request("PUT", { body, token: adminToken, ip }), ctx({ slug, matchId }));
    const matchId = view.stages[0]!.matches[0]!.id;
    expect(await errorOf(await put(matchId, { homeScore: -1, awayScore: 0 }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    expect(await errorOf(await put(matchId, { homeScore: 1, awayScore: 1 }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    expect(await errorOf(await put("missing", { homeScore: 1, awayScore: 0 }))).toEqual({
      status: 404,
      code: "NOT_FOUND",
    });
    expect(
      await errorOf(
        await put(other.view.stages[0]!.matches[0]!.id, { homeScore: 1, awayScore: 0 }),
      ),
    ).toEqual({
      status: 404,
      code: "NOT_FOUND",
    });
  });

  it("returns 409 for stale versions and for edits that need confirmation", async () => {
    const { slug, adminToken, view } = await started(["A", "B", "C", "D"], "SINGLE_ELIM");
    const put = (matchId: string, body: unknown) =>
      resultRoute(request("PUT", { body, token: adminToken, ip }), ctx({ slug, matchId }));
    const [semi1, semi2, final] = view.stages[0]!.matches;
    await put(semi1!.id, { homeScore: 1, awayScore: 0 });
    expect(
      await errorOf(await put(semi1!.id, { homeScore: 2, awayScore: 0, expectedVersion: 0 })),
    ).toEqual({
      status: 409,
      code: "VERSION_CONFLICT",
    });
    await put(semi2!.id, { homeScore: 1, awayScore: 0 });
    await put(final!.id, { homeScore: 1, awayScore: 0 });
    const res = await put(semi1!.id, { homeScore: 0, awayScore: 1 });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({
      error: { code: "CONFIRMATION_REQUIRED", details: { invalidated: [{ id: final!.id }] } },
    });
    const confirmed = await put(semi1!.id, { homeScore: 0, awayScore: 1, confirmReset: true });
    expect(await confirmed.json()).toMatchObject({
      resetMatchIds: [final!.id],
      status: "IN_PROGRESS",
    });
  });
});

describe("POST /api/t/:slug/schedule", () => {
  const body = { venues: ["Court 1"], startTime: "2026-11-01T09:00:00Z", slotMinutes: 45 };

  it("schedules open matches", async () => {
    const { slug, adminToken } = await started(["A", "B", "C"]);
    const res = await scheduleRoute(
      request("POST", { body, token: adminToken, ip }),
      ctx({ slug }),
    );
    expect(await res.json()).toEqual({ scheduled: 3, unscheduled: [] });
    const view = (await (await getViewRoute(request("GET"), ctx({ slug }))).json()) as PublicView;
    expect(view.venues.map((v) => v.name)).toEqual(["Court 1"]);
    expect(
      view.stages[0]!.matches.every(
        (m) => m.scheduledAt !== null && m.venueId === view.venues[0]!.id,
      ),
    ).toBe(true);
  });

  it("validates the body and requires a started tournament", async () => {
    const { slug, adminToken } = await withTeams(["A", "B"]);
    const post = (b: unknown) =>
      scheduleRoute(request("POST", { body: b, token: adminToken, ip }), ctx({ slug }));
    expect(await errorOf(await post({ ...body, slotMinutes: 1 }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    expect(await errorOf(await post(body))).toEqual({ status: 409, code: "INVALID_STATE" });
  });
});

describe("PUT /api/t/:slug/matches/:matchId/status", () => {
  it("marks a match live and shows it in the public view", async () => {
    const { slug, adminToken, view } = await started(["A", "B"]);
    const match = view.stages[0]!.matches[0]!;
    const res = await statusRoute(
      request("PUT", {
        body: { status: "LIVE", expectedVersion: match.version },
        token: adminToken,
        ip,
      }),
      ctx({ slug, matchId: match.id }),
    );
    expect(await res.json()).toEqual({ status: "LIVE", version: match.version + 1 });
    const after = (await (await getViewRoute(request("GET"), ctx({ slug }))).json()) as PublicView;
    expect(after.stages[0]!.matches[0]!.status).toBe("LIVE");
  });

  it("validates the status and refuses finished matches", async () => {
    const { slug, adminToken, view } = await started(["A", "B"]);
    const match = view.stages[0]!.matches[0]!;
    const put = (body: unknown) =>
      statusRoute(
        request("PUT", { body, token: adminToken, ip }),
        ctx({ slug, matchId: match.id }),
      );
    expect(await errorOf(await put({ status: "FINISHED" }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    await resultRoute(
      request("PUT", { body: { homeScore: 1, awayScore: 0 }, token: adminToken, ip }),
      ctx({ slug, matchId: match.id }),
    );
    expect(await errorOf(await put({ status: "LIVE" }))).toEqual({
      status: 409,
      code: "INVALID_STATE",
    });
  });
});

describe("PUT /api/t/:slug/matches/:matchId/forfeit", () => {
  it("awards a walkover to the opponent and returns the updated view", async () => {
    const { slug, adminToken, view } = await started(["A", "B"], "SINGLE_ELIM");
    const match = view.stages[0]!.matches[0]!;
    const res = await forfeitRoute(
      request("PUT", {
        body: { teamId: match.homeTeamId, expectedVersion: match.version },
        token: adminToken,
        ip,
      }),
      ctx({ slug, matchId: match.id }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; view: PublicView };
    expect(body.status).toBe("COMPLETED");
    expect(body.view.stages[0]!.matches[0]).toMatchObject({
      homeScore: 0,
      awayScore: 3,
      decidedBy: "WALKOVER",
    });
    expect(body.view.championTeamId).toBe(match.awayTeamId);
  });

  it("rejects bodies without a team and teams outside the match", async () => {
    const { slug, adminToken, view } = await started(["A", "B"]);
    const match = view.stages[0]!.matches[0]!;
    const put = (body: unknown) =>
      forfeitRoute(
        request("PUT", { body, token: adminToken, ip }),
        ctx({ slug, matchId: match.id }),
      );
    expect(await errorOf(await put({}))).toEqual({ status: 400, code: "VALIDATION" });
    expect(await errorOf(await put({ teamId: "someone-else" }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
  });
});

describe("knockout draws through the result route", () => {
  it("accepts a draw decided on penalties and advances the shoot-out winner", async () => {
    const { slug, adminToken, view } = await started(["A", "B", "C", "D"], "SINGLE_ELIM");
    const semi = view.stages[0]!.matches[0]!;
    const put = (body: unknown) =>
      resultRoute(request("PUT", { body, token: adminToken, ip }), ctx({ slug, matchId: semi.id }));
    expect(await errorOf(await put({ homeScore: 2, awayScore: 2 }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    expect(
      await errorOf(await put({ homeScore: 2, awayScore: 2, decidedBy: "SUDDEN_DEATH" })),
    ).toEqual({
      status: 400,
      code: "VALIDATION",
    });
    const res = await put({
      homeScore: 2,
      awayScore: 2,
      decidedBy: "PENALTIES",
      winnerTeamId: semi.awayTeamId,
    });
    const body = (await res.json()) as { view: PublicView };
    const final = body.view.stages[0]!.matches.find((m) => m.round === 2)!;
    expect(final.homeTeamId).toBe(semi.awayTeamId);
    expect(body.view.stages[0]!.matches[0]).toMatchObject({
      decidedBy: "PENALTIES",
      winnerTeamId: semi.awayTeamId,
    });
  });
});

describe("PATCH /api/t/:slug/teams/:teamId", () => {
  it("renames a team after the start, and refuses duplicates and empty names", async () => {
    const { slug, adminToken: token, teams } = await started(["Loins", "Sharks"]);
    const rename = (name: string) =>
      renameTeamRoute(
        request("PATCH", { body: { name }, token, ip }),
        ctx({ slug, teamId: teams[0]!.id }),
      );
    const ok = await rename("Lions");
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ teams: [{ name: "Lions" }, { name: "Sharks" }] });
    expect(await errorOf(await rename("SHARKS"))).toEqual({ status: 409, code: "DUPLICATE" });
    expect(await errorOf(await rename(" "))).toEqual({ status: 400, code: "VALIDATION" });
  });
});

describe("PUT /api/t/:slug/teams/:teamId/withdrawn", () => {
  it("withdraws a team, shows it, and rejects anything but true or false", async () => {
    const { slug, adminToken: token, teams } = await started(["A", "B", "C"]);
    const put = (body: unknown) =>
      withdrawnRoute(request("PUT", { body, token, ip }), ctx({ slug, teamId: teams[0]!.id }));
    const ok = await put({ withdrawn: true });
    expect(ok.status).toBe(200);
    expect((await ok.json()).changedMatchIds).toHaveLength(2);
    const view = await (await getViewRoute(request("GET", { ip }), ctx({ slug }))).json();
    expect(view.teams.map((x: { withdrawn: boolean }) => x.withdrawn)).toEqual([
      true,
      false,
      false,
    ]);
    expect(await errorOf(await put({ withdrawn: "yes" }))).toEqual({
      status: 400,
      code: "VALIDATION",
    });
  });
});

describe("POST /api/t/:slug/matches/:matchId/clear", () => {
  it("clears a result, returns the view, and refuses a second time", async () => {
    const { slug, adminToken: token, view } = await started(["A", "B"]);
    const matchId = view.stages[0]!.matches[0]!.id;
    const params = ctx({ slug, matchId });
    await resultRoute(request("PUT", { body: { homeScore: 1, awayScore: 0 }, token, ip }), params);
    const clear = () =>
      clearRoute(request("POST", { body: { expectedVersion: 1 }, token, ip }), params);
    const ok = await clear();
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({
      status: "IN_PROGRESS",
      view: { stages: [{ matches: [{ status: "SCHEDULED", homeScore: null }] }] },
    });
    expect(await errorOf(await clear())).toEqual({ status: 409, code: "VERSION_CONFLICT" });
  });

  it("refuses to clear without saying which version of the result is meant", async () => {
    const { slug, adminToken: token, view } = await started(["A", "B"]);
    const matchId = view.stages[0]!.matches[0]!.id;
    const params = ctx({ slug, matchId });
    await resultRoute(request("PUT", { body: { homeScore: 1, awayScore: 0 }, token, ip }), params);
    const response = await clearRoute(request("POST", { body: {}, token, ip }), params);
    expect(await errorOf(response)).toEqual({ status: 400, code: "VALIDATION" });
  });
});

describe("text that cannot be stored", () => {
  // JSON can carry these, but PostgreSQL refuses the first two and no name needs the last.
  const broken = {
    "a NUL": "A\0B",
    "half an emoji": "A\ud83c",
    "a control character": "A\x1b[31m",
  };

  it.each(Object.entries(broken))("is refused in every field: %s", async (_, text) => {
    const draft = await withTeams(["A", "B"]);
    const running = await started(["A", "B"]);
    const at = ctx({ slug: draft.slug });
    const team = ctx({ slug: draft.slug, teamId: draft.teams[0]!.id });
    const send = (method: string, body: unknown, { adminToken: token } = draft) =>
      request(method, { body, token, ip });
    const config = { format: "ROUND_ROBIN" };
    const stage = { ...newStage("s1", { name: text, kind: "KNOCKOUT" }) };
    const schedule = { venues: [text], startTime: "2027-01-01T09:00:00Z", slotMinutes: 30 };
    const adjustments = [{ points: -1, reason: text, stage: null }];
    const attempts = [
      createTournamentRoute(send("POST", { name: text, sport: "Go", config })),
      createTournamentRoute(send("POST", { name: "Cup", sport: text, config })),
      addTeamsRoute(send("POST", { names: ["Fine", text] }), at),
      addTeamsRoute(send("POST", { names: [{ name: "Fine", region: text }] }), at),
      renameTeamRoute(send("PATCH", { name: text }), team),
      formatRoute(
        send("PUT", { config: { format: "CUSTOM", custom: { drawSeed: 1, stages: [stage] } } }),
        at,
      ),
      scheduleRoute(send("POST", schedule, running), ctx({ slug: running.slug })),
      adjustmentsRoute(
        send("PUT", { adjustments }, running),
        ctx({ slug: running.slug, teamId: running.teams[0]!.id }),
      ),
    ];
    for (const response of await Promise.all(attempts))
      expect(await errorOf(response)).toEqual({ status: 400, code: "VALIDATION" });
    const view = (await (await getViewRoute(request("GET"), at)).json()) as PublicView;
    expect(view.teams.map((x) => x.name)).toEqual(["A", "B"]);
  });

  it("finds nothing at an address with a NUL", async () => {
    const { slug, adminToken: token } = await withTeams(["A", "B"]);
    const headers = { authorization: `Bearer ${token}`, "x-forwarded-for": ip };
    const at = (path: string, method: string) =>
      new Request(`http://localhost/api/t/${path}`, { method, headers });
    const responses = [
      getViewRoute(at("a%00b", "GET"), ctx({ slug: "a\0b" })),
      eventsRoute(at("a%00b/events", "GET"), ctx({ slug: "a\0b" })),
      startRoute(at("a%00b/start", "POST"), ctx({ slug: "a\0b" })),
      activateLinkRoute(at("a%00b/admin-link", "PUT"), ctx({ slug: "a\0b" })),
      removeTeamRoute(at(`${slug}/teams/a%00b`, "DELETE"), ctx({ slug, teamId: "a\0b" })),
    ];
    for (const response of await Promise.all(responses))
      expect(await errorOf(response)).toEqual({ status: 404, code: "NOT_FOUND" });
  });

  it("does not affect names in any script, with accents or whole emoji", async () => {
    const { slug, teams } = await withTeams(REAL_NAMES);
    expect(teams.map((x) => x.name)).toEqual(REAL_NAMES);
    const view = await getViewRoute(request("GET"), ctx({ slug }));
    expect(((await view.json()) as PublicView).teams.map((x) => x.name)).toEqual(REAL_NAMES);
  });
});

describe("/api/t/:slug/admin-link", () => {
  it("replaces the link: afterwards every admin route refuses the old code", async () => {
    const { slug, adminToken: old, teams, view } = await started(["A", "B"]);
    const at = ctx({ slug });
    const match = ctx({ slug, matchId: view.stages[0]!.matches[0]!.id });
    const prepared = await prepareLinkRoute(request("POST", { token: old, ip }), at);
    expect(prepared.status).toBe(201);
    expect(prepared.headers.get("cache-control")).toBe("no-store");
    const { adminToken: token } = (await prepared.json()) as { adminToken: string };
    expect((await checkLinkRoute(request("GET", { token, ip }), at)).status).toBe(401);
    expect((await activateLinkRoute(request("PUT", { token, ip }), at)).status).toBe(204);
    expect((await checkLinkRoute(request("GET", { token, ip }), at)).status).toBe(204);

    const result = { homeScore: 1, awayScore: 0 };
    const send = (method: string, body?: unknown) => request(method, { token: old, ip, body });
    const attempts = [
      checkLinkRoute(send("GET"), at),
      prepareLinkRoute(send("POST"), at),
      activateLinkRoute(send("PUT"), at),
      addTeamsRoute(send("POST", { names: ["C"] }), at),
      reorderRoute(send("PUT", { teamIds: teams.map((x) => x.id) }), at),
      removeTeamRoute(send("DELETE"), ctx({ slug, teamId: teams[0]!.id })),
      renameTeamRoute(send("PATCH", { name: "Z" }), ctx({ slug, teamId: teams[0]!.id })),
      startRoute(send("POST"), at),
      scheduleRoute(send("POST", {}), at),
      resultRoute(send("PUT", result), match),
      forfeitRoute(send("PUT", { teamId: teams[0]!.id }), match),
      clearRoute(send("POST", { expectedVersion: 0 }), match),
      statusRoute(send("PUT", { status: "LIVE" }), match),
    ];
    for (const response of await Promise.all(attempts))
      expect(await errorOf(response)).toEqual({ status: 401, code: "UNAUTHORIZED" });
    expect((await resultRoute(request("PUT", { token, ip, body: result }), match)).status).toBe(
      200,
    );
  });

  it("slows down guessing, also on activation", async () => {
    const { slug } = await create();
    const statuses: number[] = [];
    for (let i = 0; i < 122; i++)
      statuses.push(
        (await activateLinkRoute(request("PUT", { token: `g${i}`, ip }), ctx({ slug }))).status,
      );
    expect(statuses[0]).toBe(401);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("a change that was let in just before the admin link was replaced", () => {
  const body = {
    names: ["Late"],
    name: "Late",
    config: { format: "SINGLE_ELIM" },
    withdrawn: true,
    adjustments: [{ points: -1, reason: "Late", stage: null }],
    homeScore: 1,
    awayScore: 0,
    expectedVersion: 0,
    status: "LIVE",
    venues: ["Late"],
    startTime: "2027-01-10T04:30:00Z",
    slotMinutes: 30,
    role: "SCORER",
    open: true,
    ids: ["x"],
    accept: true,
  };
  // Every request that changes a tournament. Its text is what the test for forgotten routes reads.
  const changes = {
    "DELETE t/[slug]": removeRoute,
    "POST t/[slug]/admin-link": prepareLinkRoute,
    "PUT t/[slug]/format": formatRoute,
    "POST t/[slug]/start": startRoute,
    "POST t/[slug]/schedule": scheduleRoute,
    "POST t/[slug]/teams": addTeamsRoute,
    "PUT t/[slug]/teams/order": reorderRoute,
    "PATCH t/[slug]/teams/[teamId]": renameTeamRoute,
    "DELETE t/[slug]/teams/[teamId]": removeTeamRoute,
    "PUT t/[slug]/teams/[teamId]/withdrawn": withdrawnRoute,
    "PUT t/[slug]/teams/[teamId]/adjustments": adjustmentsRoute,
    "PUT t/[slug]/matches/[matchId]/result": resultRoute,
    "PUT t/[slug]/matches/[matchId]/status": statusRoute,
    "PUT t/[slug]/matches/[matchId]/forfeit": forfeitRoute,
    "POST t/[slug]/matches/[matchId]/clear": clearRoute,
    "POST t/[slug]/helpers": addHelperRoute,
    "DELETE t/[slug]/helpers/[helperId]": removeHelperRoute,
    "PUT t/[slug]/sign-ups": openSignUpRoute,
    "PATCH t/[slug]/sign-ups": decideSignUpsRoute,
  } as unknown as Record<string, (r: Request, c: ReturnType<typeof ctx>) => Promise<Response>>;

  it.each(Object.entries(changes))("%s is refused and changes nothing", async (path, route) => {
    const started = /matches|withdrawn|adjustments|schedule/.test(path);
    const { slug, adminToken } = await withTeams(["Ants", "Bees", "Cats"]);
    if (started) await startRoute(request("POST", { token: adminToken, ip }), ctx({ slug }));
    const load = () =>
      t.db.tournament.findUniqueOrThrow({
        where: { slug },
        include: { teams: true, stages: { include: { matches: true } }, venues: true },
      });
    const { id, stages, teams } = await load();
    const match = stages[0]?.matches[0];
    // Counting the change comes right after the check of the code: replace the link just there.
    let kept: unknown;
    const spy = vi.spyOn(writes, "enforce").mockImplementationOnce(async () => {
      await activateAdminLink(t.db, slug, await prepareAdminLink(t.db, id));
      kept = await load();
    });
    const response = await route(
      request(path.split(" ")[0] as string, {
        body: {
          ...body,
          name: path.startsWith("DELETE t/[slug]") ? "API Cup" : body.name,
          teamIds: teams.map((x) => x.id).reverse(),
          teamId: match?.homeTeamId,
        },
        token: adminToken,
        ip,
      }),
      ctx({ slug, teamId: teams[0]?.id ?? "", matchId: match?.id ?? "", helperId: "x" }),
    );
    spy.mockRestore();
    expect(response.status).toBe(401);
    expect(await load()).toEqual(kept);
  });

  it("is tested for every route that changes a tournament", () => {
    const root = path.join(process.cwd(), "src/app/api");
    const found = TESTED_ROUTES.flatMap((file) =>
      [...readFileSync(path.join(root, file), "utf8").matchAll(/function (\w+)\([\s\S]*?\n}/g)]
        .filter(([text, method]) => method !== "GET" && text.includes("requireAdmin("))
        .map(([, method]) => `${method} ${file.replace("/route.ts", "")}`),
    );
    expect(found.sort()).toEqual(Object.keys(changes).sort());
  });
});

describe("what each role may do", () => {
  type Route = (r: Request, c: ReturnType<typeof ctx>) => Promise<Response>;
  /** Every admin request, by the least role that may make it. */
  const allowed = {
    SCORER: {
      "GET t/[slug]/admin-link": checkLinkRoute,
      "PUT t/[slug]/matches/[matchId]/result": resultRoute,
      "PUT t/[slug]/matches/[matchId]/status": statusRoute,
    },
    ORGANIZER: {
      "GET t/[slug]/history": historyRoute,
      "GET t/[slug]/backup": backupRoute,
      "GET t/[slug]/sign-ups": signUpsRoute,
      "PUT t/[slug]/sign-ups": openSignUpRoute,
      "PATCH t/[slug]/sign-ups": decideSignUpsRoute,
      "PUT t/[slug]/format": formatRoute,
      "POST t/[slug]/start": startRoute,
      "POST t/[slug]/schedule": scheduleRoute,
      "POST t/[slug]/teams": addTeamsRoute,
      "PUT t/[slug]/teams/order": reorderRoute,
      "PATCH t/[slug]/teams/[teamId]": renameTeamRoute,
      "DELETE t/[slug]/teams/[teamId]": removeTeamRoute,
      "PUT t/[slug]/teams/[teamId]/withdrawn": withdrawnRoute,
      "PUT t/[slug]/teams/[teamId]/adjustments": adjustmentsRoute,
      "PUT t/[slug]/matches/[matchId]/forfeit": forfeitRoute,
      "POST t/[slug]/matches/[matchId]/clear": clearRoute,
    },
    OWNER: {
      "DELETE t/[slug]": removeRoute,
      "POST t/[slug]/admin-link": prepareLinkRoute,
      "GET t/[slug]/helpers": helpersRoute,
      "POST t/[slug]/helpers": addHelperRoute,
      "DELETE t/[slug]/helpers/[helperId]": removeHelperRoute,
    },
  } as unknown as Record<"SCORER" | "ORGANIZER" | "OWNER", Record<string, Route>>;

  it("is said for every route that asks for a code", () => {
    const root = path.join(process.cwd(), "src/app/api");
    const found = TESTED_ROUTES.flatMap((file) =>
      [...readFileSync(path.join(root, file), "utf8").matchAll(/function (\w+)\([\s\S]*?\n}/g)]
        .filter(([text]) => text.includes("requireAdmin("))
        .map(([, method]) => `${method} ${file.replace("/route.ts", "")}`),
    );
    const listed = Object.values(allowed).flatMap((routes) => Object.keys(routes));
    expect(found.sort()).toEqual(listed.sort());
  });

  async function withHelpers() {
    const made = await started(["Ants", "Bees"]);
    const at = ctx({ slug: made.slug });
    const add = async (role: string) => {
      const res = await addHelperRoute(
        request("POST", { token: made.adminToken, ip, body: { name: role, role } }),
        at,
      );
      expect(res.status).toBe(201);
      expect(res.headers.get("cache-control")).toBe("no-store");
      return ((await res.json()) as { token: string }).token;
    };
    return { ...made, scorer: await add("SCORER"), organizer: await add("ORGANIZER") };
  }

  it("is refused to those below it, before anything else is looked at", async () => {
    const { slug, scorer, organizer } = await withHelpers();
    // An empty body and unknown ids: whoever is let in gets another answer than 403.
    const answer = async (name: string, route: Route, token: string) =>
      (
        await route(
          request(name.split(" ")[0] as string, {
            token,
            ip,
            body: name.startsWith("GET") ? undefined : {},
          }),
          ctx({ slug, teamId: "x", matchId: "x", helperId: "x" }),
        )
      ).status;
    for (const [least, routes] of Object.entries(allowed))
      for (const [name, route] of Object.entries(routes)) {
        const scorerIn = least === "SCORER";
        const organizerIn = least !== "OWNER";
        const got = [await answer(name, route, scorer), await answer(name, route, organizer)];
        expect([name, ...got.map((status) => status !== 403 && status !== 401)]).toEqual([
          name,
          scorerIn,
          organizerIn,
        ]);
      }
  });

  it("lets a scorekeeper enter and correct results, but not clear later ones", async () => {
    const made = await started(["A", "B", "C", "D"], "SINGLE_ELIM");
    const at = ctx({ slug: made.slug });
    const added = await addHelperRoute(
      request("POST", { token: made.adminToken, ip, body: { name: "Sam", role: "SCORER" } }),
      at,
    );
    const { token } = (await added.json()) as { token: string };
    const matches = made.view.stages[0]!.matches;
    const save = (i: number, body: Record<string, unknown>) =>
      resultRoute(
        request("PUT", { token, ip, body }),
        ctx({ slug: made.slug, matchId: matches[i]!.id }),
      );
    for (const i of [0, 1, 2])
      expect((await save(i, { homeScore: 1, awayScore: 0 })).status).toBe(200);
    const other = { homeScore: 0, awayScore: 1 };
    expect((await errorOf(await save(0, other))).code).toBe("CONFIRMATION_REQUIRED");
    expect(await errorOf(await save(0, { ...other, confirmReset: true }))).toEqual({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("ends for a helper alone when the owner cancels the link", async () => {
    const { slug, adminToken, scorer, organizer } = await withHelpers();
    const at = ctx({ slug });
    const list = await helpersRoute(request("GET", { token: adminToken, ip }), at);
    const { helpers } = (await list.json()) as { helpers: Array<{ id: string; role: string }> };
    const helperId = helpers.find((h) => h.role === "SCORER")!.id;
    const gone = await removeHelperRoute(
      request("DELETE", { token: adminToken, ip }),
      ctx({ slug, helperId }),
    );
    expect(gone.status).toBe(204);
    const check = async (token: string) =>
      (await checkLinkRoute(request("GET", { token, ip }), at)).status;
    expect([await check(scorer), await check(organizer), await check(adminToken)]).toEqual([
      401, 204, 204,
    ]);
  });
});

describe("/api/t/:slug/sign-ups", () => {
  it("takes teams from visitors, whom an organizer accepts", async () => {
    const { slug, adminToken: token } = await create();
    const at = ctx({ slug });
    const ask = (body: unknown) => signUpRoute(request("POST", { body, ip }), at);
    expect(await errorOf(await ask({ name: "Ants" }))).toEqual({
      status: 409,
      code: "INVALID_STATE",
    });
    await openSignUpRoute(request("PUT", { token, ip, body: { open: true } }), at);
    expect((await ask({ name: "Ants" })).status).toBe(204);
    for (const wrong of [{}, { name: " " }, { name: "x".repeat(61) }, { name: "a\u0000" }])
      expect((await errorOf(await ask(wrong))).status).toBe(400);
    expect((await signUpsRoute(request("GET", { ip }), at)).status).toBe(401);
    const list = await signUpsRoute(request("GET", { token, ip }), at);
    expect(list.headers.get("cache-control")).toBe("no-store");
    const { signUps } = (await list.json()) as { signUps: Array<{ id: string; name: string }> };
    expect(signUps.map((s) => s.name)).toEqual(["Ants"]);
    const body = { ids: signUps.map((s) => s.id), accept: true };
    expect((await decideSignUpsRoute(request("PATCH", { token, ip, body }), at)).status).toBe(204);
    const view = (await (await getViewRoute(request("GET", { ip }), at)).json()) as PublicView;
    expect(view.teams.map((x) => x.name)).toEqual(["Ants"]);
  });

  it("is limited per client", async () => {
    const { slug } = await create();
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++)
      statuses.push(
        (await signUpRoute(request("POST", { ip, body: { name: `T${i}` } }), ctx({ slug }))).status,
      );
    expect(statuses.slice(0, 30)).toEqual(Array(30).fill(409));
    expect(statuses[30]).toBe(429);
  });
});

describe("backup and restore", () => {
  it("makes a second tournament from the file of the first", async () => {
    const { slug, adminToken: token } = await started(["Ants", "Bees", "Cats"]);
    const at = ctx({ slug });
    expect((await backupRoute(request("GET", { ip }), at)).status).toBe(401);
    const saved = await backupRoute(request("GET", { token, ip }), at);
    expect(saved.headers.get("cache-control")).toBe("no-store");
    const backup: unknown = await saved.json();
    const restored = await restoreRoute(request("POST", { ip, body: { backup } }));
    expect(restored.status).toBe(201);
    const copy = (await restored.json()) as { slug: string; adminToken: string };
    expect(copy.slug).not.toBe(slug);
    const access = await checkLinkRoute(
      request("GET", { token: copy.adminToken, ip }),
      ctx({ slug: copy.slug }),
    );
    expect(access.status).toBe(204);
    const bad = await restoreRoute(request("POST", { ip, body: { backup: { podiumBackup: 1 } } }));
    expect(await errorOf(bad)).toEqual({ status: 400, code: "VALIDATION" });
  });
});

describe("with an invite code", () => {
  beforeEach(() => vi.stubEnv("CREATE_CODE", "spring-pilot-é"));
  afterEach(() => vi.unstubAllEnvs());

  const body = { name: "Cup", sport: "Football", config: { format: "ROUND_ROBIN" } };
  const send = (route: (r: Request) => Promise<Response>, code?: string) => {
    const req = request("POST", { body, ip });
    if (code !== undefined) req.headers.set(INVITE_HEADER, encodeURIComponent(code));
    return route(req);
  };

  it("lets only those who know it make a tournament, also from a backup", async () => {
    const refused = { status: 403, code: "INVITE_REQUIRED" };
    for (const route of [createTournamentRoute, restoreRoute])
      for (const code of [undefined, "", "spring", "spring-pilot-é "])
        expect(await errorOf(await send(route, code))).toEqual(refused);
    expect((await send(createTournamentRoute, "spring-pilot-é")).status).toBe(201);
  });

  it("does not count wrong codes as tournaments, but slows down guessing", async () => {
    const before = await t.db.rateLimit.count({ where: { id: { startsWith: "create" } } });
    await send(createTournamentRoute, "wrong");
    expect(await t.db.rateLimit.count({ where: { id: { startsWith: "create" } } })).toBe(before);
    let last = 0;
    for (let i = 0; i < 121; i++) last = (await send(createTournamentRoute, `g${i}`)).status;
    expect(last).toBe(429);
  });
});

describe("GET /api/health", () => {
  it("says whether the database answers", async () => {
    const ok = await healthRoute(request("GET", { ip }));
    expect([ok.status, ok.headers.get("cache-control")]).toEqual([200, "no-store"]);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failing = vi.spyOn(t.db.helper, "findFirst").mockImplementationOnce(() => {
      throw new Error("postgres://user:secret@host");
    });
    const bad = await healthRoute(request("GET", { ip }));
    expect(bad.status).toBe(500);
    expect(await bad.text()).not.toContain("secret");
    failing.mockRestore();
    log.mockRestore();
  });
});
