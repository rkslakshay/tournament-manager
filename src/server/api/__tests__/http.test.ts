import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { addTeamsBody, createTournamentBody, resultBody, scheduleBody } from "@/lib/api-schemas";
import { MAX_STAGES, newStage } from "@/lib/design-schema";
import { bearerToken, errorResponse, handle, parseBody } from "@/server/api/http";
import { ServiceError } from "@/server/errors";

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request("http://test/api", { method: "POST", body, headers });

describe("request size", () => {
  const anything = z.object({ names: z.array(z.string()) });

  it("refuses an oversized body before validating it", async () => {
    const huge = JSON.stringify({ names: Array(50_000).fill(1) });
    await expect(parseBody(post(huge), anything)).rejects.toMatchObject({
      code: "TOO_LARGE",
      status: 413,
    });
  });

  it("does not trust the Content-Length header", async () => {
    const request = post(JSON.stringify({ names: ["x".repeat(200_000)] }), {
      "Content-Length": "10",
    });
    await expect(parseBody(request, anything)).rejects.toMatchObject({ code: "TOO_LARGE" });
  });

  it("refuses very long lists that fit the size limit, wherever they are", async () => {
    const zeros = (n: number) => Array(n).fill(0);
    const stages = Array(40).fill({ entries: zeros(1_000) });
    for (const body of [
      { names: zeros(45_000) },
      { config: { tiebreakers: zeros(45_000) } },
      { config: { custom: { stages } } },
    ])
      await expect(parseBody(post(JSON.stringify(body)), addTeamsBody)).rejects.toMatchObject({
        code: "TOO_LARGE",
      });
  });

  it("answers a deeply nested body like any other wrong one", async () => {
    const deep = "[".repeat(900) + "]".repeat(900);
    await expect(parseBody(post(`{"names":${deep}}`), addTeamsBody)).rejects.toMatchObject({
      code: "VALIDATION",
    });
    const deeper = "[".repeat(40_000) + "]".repeat(40_000);
    await expect(parseBody(post(`{"names":${deeper}}`), addTeamsBody)).rejects.toMatchObject({
      code: "TOO_LARGE",
    });
  });

  it("names only the first problems of a long wrong list", async () => {
    const body = post(JSON.stringify({ names: Array(900).fill(0) }));
    const error = await parseBody(body, addTeamsBody).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "VALIDATION" });
    expect(JSON.stringify((error as ServiceError).details).length).toBeLessThan(5_000);
  });

  it("accepts the largest format there can be", async () => {
    const place = { from: "SEEDS", first: 1, last: 128 };
    const zone = { name: "Up", first: 1, last: 2, tone: "UP" };
    const stages = Array.from({ length: MAX_STAGES }, (_, i) => ({
      ...newStage(`s${i + 1}`, { name: `Stage ${i + 1}`, kind: "LEAGUE", groups: 32 }),
      entries: Array(8).fill(place),
      groupNames: Array(32).fill("x".repeat(30)),
      zones: Array(6).fill(zone),
    }));
    const config = { format: "CUSTOM", custom: { stages, drawSeed: 1 } };
    const body = post(JSON.stringify({ name: "Cup", sport: "Go", config }));
    await expect(parseBody(body, createTournamentBody)).resolves.toMatchObject({ name: "Cup" });
  });

  it("accepts the longest team list, and letters split between chunks", async () => {
    const teams = Array.from({ length: 128 }, (_, i) => ({
      name: `${i}`.padEnd(60, "ह"),
      region: "ह".repeat(40),
      rating: 100_000,
    }));
    const parsed = await parseBody(post(JSON.stringify({ names: teams })), addTeamsBody);
    expect(JSON.stringify(parsed)).toContain(teams.at(-1)!.name);
  });
});

describe("errorResponse", () => {
  it("maps service errors to their status and the standard body", async () => {
    const res = errorResponse(
      new ServiceError("CONFIRMATION_REQUIRED", "Confirm", { invalidated: [] }),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: { code: "CONFIRMATION_REQUIRED", message: "Confirm", details: { invalidated: [] } },
    });
  });

  it("omits details when there are none and sets Retry-After for rate limits", async () => {
    expect(await errorResponse(new ServiceError("NOT_FOUND", "Gone")).json()).toEqual({
      error: { code: "NOT_FOUND", message: "Gone" },
    });
    const limited = errorResponse(
      new ServiceError("RATE_LIMITED", "Slow down", { retryAfterSeconds: 30 }),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("30");
  });

  it("maps zod errors to 400 and unknown errors to a generic 500", async () => {
    const zodError = z.object({ a: z.string() }).safeParse({}).error;
    expect(errorResponse(zodError).status).toBe(400);
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = errorResponse(new Error("database exploded"));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("exploded");
    spy.mockRestore();
  });
});

describe("parseBody", () => {
  it("validates JSON bodies", async () => {
    await expect(parseBody(post('{"names":["A"]}'), addTeamsBody)).resolves.toEqual({
      names: ["A"],
    });
    await expect(parseBody(post("{nope"), addTeamsBody)).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringMatching(/JSON/),
    });
    await expect(parseBody(post('{"names":[]}'), addTeamsBody)).rejects.toMatchObject({
      code: "VALIDATION",
      details: expect.anything(),
    });
  });
});

describe("handle", () => {
  it("passes responses through and converts thrown errors", async () => {
    expect((await handle(async () => new Response("ok"))).status).toBe(200);
    expect(
      (await handle(async () => Promise.reject(new ServiceError("UNAUTHORIZED", "no")))).status,
    ).toBe(401);
  });
});

describe("bearerToken", () => {
  it("reads Authorization: Bearer tokens", () => {
    expect(bearerToken(post("", { Authorization: "Bearer abc" }))).toBe("abc");
    expect(bearerToken(post("", { Authorization: "bearer  xyz " }))).toBe("xyz");
    expect(bearerToken(post("", { Authorization: "Basic abc" }))).toBeNull();
    expect(bearerToken(post(""))).toBeNull();
  });
});

describe("request schemas", () => {
  it("accept valid bodies and fill defaults", () => {
    expect(
      createTournamentBody.parse({
        name: " Cup ",
        sport: "Chess",
        config: { format: "SINGLE_ELIM" },
      }),
    ).toMatchObject({
      name: "Cup",
      config: { thirdPlaceMatch: false },
    });
    expect(
      scheduleBody.parse({
        venues: ["Court 1"],
        startTime: "2026-11-01T09:00:00Z",
        slotMinutes: 30,
      }).minRestSlots,
    ).toBe(0);
    expect(resultBody.parse({ homeScore: 1, awayScore: 0 })).toEqual({
      homeScore: 1,
      awayScore: 0,
    });
  });

  it("reject invalid bodies", () => {
    expect(resultBody.safeParse({ homeScore: 1.5, awayScore: 0 }).success).toBe(false);
    expect(resultBody.safeParse({ homeScore: "1", awayScore: 0 }).success).toBe(false);
    expect(
      scheduleBody.safeParse({ venues: [], startTime: "2026-11-01T09:00:00Z", slotMinutes: 30 })
        .success,
    ).toBe(false);
    expect(
      scheduleBody.safeParse({ venues: ["A"], startTime: "tomorrow", slotMinutes: 30 }).success,
    ).toBe(false);
    expect(addTeamsBody.safeParse({ names: ["  "] }).success).toBe(false);
  });
});
