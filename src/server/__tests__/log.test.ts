import { Prisma } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorResponse } from "../api/http";
import { ServiceError } from "../errors";
import { failureEvent, report, warnOnceAMinute } from "../log";

describe("the log of problems", () => {
  const lines: string[] = [];
  const last = () => JSON.parse(lines.at(-1)!) as Record<string, unknown>;

  beforeEach(() => {
    lines.length = 0;
    vi.spyOn(console, "error").mockImplementation((line: string) => void lines.push(line));
    vi.spyOn(console, "warn").mockImplementation((line: string) => void lines.push(line));
  });
  afterEach(() => vi.restoreAllMocks());

  it("says what failed and where, but never the message, which may hold a name or a code", () => {
    const secret = "Team Maria, code abc123\n  postgres://user:pass@host";
    report("request_failed", new TypeError(secret));
    expect(last()).toMatchObject({ event: "request_failed", error: "TypeError" });
    expect(last().at).toContainEqual(expect.stringContaining("log.test.ts"));
    report("request_failed", secret);
    expect(last()).toEqual({ event: "request_failed", error: "string" });
    report("request_failed", undefined);
    expect(lines.join("\n")).not.toMatch(/Maria|abc123|user:pass/);
    expect(lines.every((line) => !line.includes("\n"))).toBe(true);
  });

  it("tells an unreachable database from other failures", () => {
    const options = { clientVersion: "6", code: "P2024" };
    const init = new Prisma.PrismaClientInitializationError("no", "6", "P1001");
    const busy = new Prisma.PrismaClientKnownRequestError("no", options);
    const other = new Prisma.PrismaClientKnownRequestError("no", { ...options, code: "P2002" });
    expect([init, busy, other, new Error("x"), null].map(failureEvent)).toEqual([
      "database_unavailable",
      "database_unavailable",
      "request_failed",
      "request_failed",
      "request_failed",
    ]);
    errorResponse(init);
    expect(last()).toMatchObject({ event: "database_unavailable", code: "P1001" });
    report(
      "x",
      new Prisma.PrismaClientUnknownRequestError('PostgresError { code: "53100", "Maria" }', {
        clientVersion: "6",
      }),
    );
    expect(last().code).toBe("53100");
  });

  it("reports a change that did not get its turn, but not what a visitor did wrong", () => {
    errorResponse(new ServiceError("VERSION_CONFLICT", "Changed meanwhile"));
    expect(lines).toEqual([]);
    errorResponse(new ServiceError("BUSY", "Try again"));
    expect(last()).toMatchObject({ event: "change_not_saved", code: "BUSY" });
  });

  it("reports a reached limit once a minute", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(3_000_000_000_000);
    for (let i = 0; i < 50; i++) warnOnceAMinute("limit_reached", "a");
    warnOnceAMinute("limit_reached", "b");
    expect(lines).toHaveLength(2);
    now.mockReturnValue(3_000_000_061_000);
    warnOnceAMinute("limit_reached", "a");
    expect(last()).toEqual({ event: "limit_reached", limit: "a" });
    expect(lines).toHaveLength(3);
  });
});
