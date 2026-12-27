import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as createTournament } from "@/app/api/tournaments/route";
import { POST as addTeams } from "@/app/api/t/[slug]/teams/route";
import { GET as getView } from "@/app/api/t/[slug]/route";
import { POST as schedule } from "@/app/api/t/[slug]/schedule/route";
import { PUT as activate } from "@/app/api/t/[slug]/admin-link/route";
import { clientAddress, UNKNOWN_CLIENT } from "@/server/api/client-address";
import { limitRead, RateLimiter, SharedLimit, takeStream } from "@/server/api/rate-limit";
import type { TestDb } from "@/server/__tests__/test-db";
import { ctx, request, useApiTestDb } from "./api-test-utils";

describe("RateLimiter", () => {
  it("allows up to the limit per window, then reports when to retry", () => {
    let now = 0;
    const limiter = new RateLimiter({ limit: 2, windowMs: 10_000, now: () => now });
    expect(limiter.hit("a")).toEqual({ allowed: true, remaining: 1, retryAfterSeconds: 0 });
    expect(limiter.hit("a").allowed).toBe(true);
    now = 2_500;
    expect(limiter.hit("a")).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 8 });
    expect(limiter.hit("b").allowed).toBe(true);
    now = 10_000;
    expect(limiter.hit("a").allowed).toBe(true);
  });

  it("prunes expired windows once it tracks many keys", () => {
    let now = 0;
    const limiter = new RateLimiter({ limit: 1, windowMs: 1_000, now: () => now });
    for (let i = 0; i < 10_000; i++) limiter.hit(`k${i}`);
    now = 5_000;
    expect(limiter.hit("k1").allowed).toBe(true);
  });
});

describe("clientAddress", () => {
  const from = (forwarded?: string) =>
    clientAddress(
      new Request("http://x", { headers: forwarded ? { "x-forwarded-for": forwarded } : {} }),
    );
  afterEach(() => {
    process.env.TRUSTED_PROXIES = "1";
    delete process.env.VERCEL;
  });

  it("believes only what the trusted proxy added, never what the client claims before it", () => {
    expect(from("9.9.9.9")).toBe("9.9.9.9");
    expect(from("1.1.1.1, 9.9.9.9")).toBe("9.9.9.9");
    process.env.TRUSTED_PROXIES = "2";
    expect(from("1.1.1.1, 9.9.9.9, 10.0.0.1")).toBe("9.9.9.9");
    // Fewer entries than proxies: the request went around one of them.
    expect(from("9.9.9.9")).toBe(UNKNOWN_CLIENT);
  });

  it("ignores the header without a trusted proxy, and trusts the one of Vercel", () => {
    for (const value of ["", "0", "-1", "yes", "1.5"]) {
      process.env.TRUSTED_PROXIES = value;
      expect(from("1.1.1.1")).toBe(UNKNOWN_CLIENT);
    }
    process.env.TRUSTED_PROXIES = "";
    process.env.VERCEL = "1";
    expect(from("1.1.1.1")).toBe("1.1.1.1");
  });

  it("counts missing and malformed addresses together", () => {
    const odd = [undefined, "", ",", "unknown", "1.2.3", "1.2.3.4:80", "' OR 1=1", "fe80::1%eth0"];
    expect(odd.map(from)).toEqual(odd.map(() => UNKNOWN_CLIENT));
  });

  it("counts an IPv6 network once, however its addresses are written", () => {
    const network = "2001:db8:0:7::/64";
    expect(from("2001:db8:0:7::1")).toBe(network);
    expect(from("2001:0DB8:0000:0007:ffff:1:2:3")).toBe(network);
    expect(from("2001:db8:0:8::1")).not.toBe(network);
    expect(from("::1")).toBe("0:0:0:0::/64");
    expect(from("::ffff:1.2.3.4")).toBe("1.2.3.4");
  });
});

describe("SharedLimit", () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await useApiTestDb();
  });
  afterAll(async () => t.cleanup());
  afterEach(() => vi.restoreAllMocks());

  const minute = 60_000;
  const attempts = async (servers: SharedLimit[], n: number, key = "client", factor = 1) => {
    const results = await Promise.allSettled(
      Array.from({ length: n }, (_, i) => servers[i % servers.length]!.enforce(key, factor)),
    );
    return results.filter((r) => r.status === "fulfilled").length;
  };
  /** Like separate servers: each has its own memory, and only the database in common. */
  const servers = (name: string, max: number, count = 2) =>
    Array.from({ length: count }, () => new SharedLimit(name, max, minute));
  /** Middle of a window, so that a test never runs into the next one. */
  const at = (time = 1_800_000_030_000) => vi.spyOn(Date, "now").mockReturnValue(time);

  it("counts the requests of all servers together, also when they come at once", async () => {
    at();
    const [a, b, c] = servers("together", 10, 3);
    expect(await attempts([a!, b!], 10)).toBe(10);
    expect(await attempts([c!], 5)).toBe(0);
    const [row] = await t.db.rateLimit.findMany({ where: { id: { startsWith: "together:" } } });
    expect(row!.count).toBe(15);
    await expect(c!.enforce("client")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
      details: { retryAfterSeconds: 30 },
    });
  });

  it("counts every client and every limit alone, and starts again in the next window", async () => {
    const now = at();
    const [a] = servers("alone", 2);
    const [other] = servers("another", 2);
    expect(await attempts([a!], 3)).toBe(2);
    expect(await attempts([a!], 2, "somebody else")).toBe(2);
    expect(await attempts([other!], 2)).toBe(2);
    now.mockReturnValue(1_800_000_030_000 + minute);
    expect(await attempts([a!], 3)).toBe(2);
    expect(await attempts([a!], 25, "unknown", 10)).toBe(20);
  });

  it("stores no address, and removes old counts", async () => {
    const now = at(1_900_000_030_000);
    const [a] = servers("tidy", 5);
    await a!.enforce("203.0.113.77");
    const rows = () => t.db.rateLimit.findMany({ where: { id: { startsWith: "tidy:" } } });
    expect(JSON.stringify(await rows())).not.toContain("203.0.113");
    now.mockReturnValue(1_900_000_030_000 + 11 * minute);
    await a!.enforce("later");
    expect(await rows()).toHaveLength(1);
  });

  it("stops writing to the database for a client that this server has had enough of", async () => {
    at();
    const [a] = servers("flood", 3);
    await attempts([a!], 50);
    const [row] = await t.db.rateLimit.findMany({ where: { id: { startsWith: "flood:" } } });
    expect(row!.count).toBe(3);
  });

  it("still limits by its own count while the shared one fails, then shares again", async () => {
    at(2_000_000_030_000);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const healthy = t.db;
    const [a, b] = servers("failing", 4);
    await a!.enforce("client");
    const holder = globalThis as { prisma?: unknown };
    holder.prisma = {
      rateLimit: {
        deleteMany: () => Promise.reject(new Error("postgres://user:secret@host")),
        upsert: () => Promise.reject(new Error("postgres://user:secret@host")),
      },
    };
    try {
      expect(await attempts([a!], 6)).toBe(3);
    } finally {
      holder.prisma = healthy;
    }
    // Said once, without the details of the database.
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0])).toContain("shared_limits_unavailable");
    expect(String(log.mock.calls[0])).not.toContain("secret");
    // One of the four was counted by both; the second server allows the other three.
    expect(await attempts([b!], 6)).toBe(3);
  });
});

describe("live connections", () => {
  it("are limited per client, and a place is given back once", () => {
    const req = (ip: string) => request("GET", { ip });
    const taken = Array.from({ length: 200 }, () => takeStream(req("7.7.7.7")));
    expect(() => takeStream(req("7.7.7.7"))).toThrow("Too many requests");
    takeStream(req("7.7.7.8"))();
    taken[0]!();
    taken[0]!();
    const again = takeStream(req("7.7.7.7"));
    expect(() => takeStream(req("7.7.7.7"))).toThrow("Too many requests");
    [again, ...taken.slice(1)].forEach((giveBack) => giveBack());
  });
});

describe("rate-limited routes", () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await useApiTestDb();
  });
  afterAll(async () => t.cleanup());

  const body = { name: "Limited", sport: "Chess", config: { format: "ROUND_ROBIN" } };

  it("limits tournament creation to 10 per hour per client", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++)
      statuses.push((await createTournament(request("POST", { body, ip: "20.0.0.1" }))).status);
    expect(statuses.slice(0, 10).every((s) => s === 201)).toBe(true);
    const limited = await createTournament(request("POST", { body, ip: "20.0.0.1" }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toMatch(/^\d+$/);
    expect(await limited.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect((await createTournament(request("POST", { body, ip: "20.0.0.2" }))).status).toBe(201);
  });

  const create = async (ip: string) =>
    (await (await createTournament(request("POST", { body, ip }))).json()) as {
      slug: string;
      adminToken: string;
    };
  const add = (slug: string, token: string, name: string, ip: string) =>
    addTeams(request("POST", { body: { names: [name] }, token, ip }), ctx({ slug }));

  it("limits creations that come at the same moment, and stores only the allowed ones", async () => {
    const at = { ...body, name: "All at once" };
    const answers = await Promise.all(
      Array.from({ length: 25 }, () =>
        createTournament(request("POST", { body: at, ip: "20.0.0.3" })),
      ),
    );
    expect(answers.filter((r) => r.status === 201)).toHaveLength(10);
    expect(answers.filter((r) => r.status === 429)).toHaveLength(15);
    expect(await t.db.tournament.count({ where: { name: at.name } })).toBe(10);
  });

  it("is not dodged by claiming another address", async () => {
    const claim = (i: number) => request("POST", { body, ip: `1.1.1.${i}, 20.0.0.4` });
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await createTournament(claim(i))).status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(10);
  });

  it("limits wrong codes, but not the organizer on the same network", async () => {
    const { slug, adminToken } = await create("30.0.0.1");
    const statuses: number[] = [];
    for (let i = 0; i < 121; i++) statuses.push((await add(slug, "wrong", "X", "30.0.0.9")).status);
    expect(statuses.slice(0, 120).every((s) => s === 401)).toBe(true);
    expect(statuses[120]).toBe(429);
    const replace = await activate(
      request("PUT", { token: "wrong", ip: "30.0.0.9" }),
      ctx({ slug }),
    );
    expect(replace.status).toBe(429);
    expect((await add(slug, adminToken, "Real", "30.0.0.9")).status).toBe(201);
    const teams = await t.db.team.findMany({ where: { tournament: { slug } } });
    expect(teams.map((team) => team.name)).toEqual(["Real"]);
  });

  it("limits the changes to one tournament, from any address, and leaves others alone", async () => {
    const [one, two] = [await create("40.0.0.1"), await create("40.0.0.1")];
    const wrongOrder = () => add(one.slug, one.adminToken, "", `40.0.1.${Math.random()}`);
    const statuses = [];
    for (let i = 0; i < 121; i++) statuses.push((await wrongOrder()).status);
    expect([statuses[119], statuses[120]]).toEqual([400, 429]);
    expect((await add(two.slug, two.adminToken, "A", "40.0.0.1")).status).toBe(201);
  });

  it("runs the scheduler at most ten times a minute for one tournament", async () => {
    const { slug, adminToken: token } = await create("50.0.0.1");
    const run = () =>
      schedule(
        request("POST", {
          body: { venues: ["A"], startTime: "2027-01-10T10:00:00Z", slotMinutes: 30 },
          token,
        }),
        ctx({ slug }),
      );
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await run()).status);
    // 409: it has not started. Only the count matters here.
    expect(statuses).toEqual([...Array<number>(10).fill(409), 429]);
  });

  it("limits reading per client, without writing to the database", async () => {
    const { slug } = await create("60.0.0.1");
    const before = await t.db.rateLimit.count();
    const read = (ip: string) => getView(request("GET", { ip }), ctx({ slug }));
    expect((await read("60.0.0.2")).status).toBe(200);
    // Only counted, by what the route calls: 3,000 whole requests take a busy computer over 30 s.
    const counted = request("GET", { ip: "60.0.0.2" });
    for (let i = 0; i < 2_998; i++) limitRead(counted);
    expect((await read("60.0.0.2")).status).toBe(200);
    expect((await read("60.0.0.2")).status).toBe(429);
    expect((await read("60.0.0.3")).status).toBe(200);
    expect(await t.db.rateLimit.count()).toBe(before);
  });
});
