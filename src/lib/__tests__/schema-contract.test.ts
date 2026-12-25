import { describe, expect, it } from "vitest";
import {
  addTeamsBody,
  adjustmentsBody,
  createTournamentBody,
  matchDetailsSchema,
  resultBody,
  scheduleBody,
} from "../api-schemas";
import { newStage } from "../design-schema";
import { tournamentConfigSchema } from "../tournament-config";

/** What requests and stored data rely on, whatever version of the validation library is installed. */

const design = {
  stages: [
    {
      ...newStage("s1", { name: "Groups", kind: "SWISS" }),
      entries: [{ from: "SEEDS", first: 1, last: null }],
      ending: { type: "RECORD", wins: 3, losses: 3 },
    },
  ],
  drawSeed: 1,
};
const custom = { format: "CUSTOM", allowDraws: false, custom: design };
const messages = (r: { error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe("numbers", () => {
  const score = (homeScore: unknown) => resultBody.safeParse({ homeScore, awayScore: 0 }).success;

  it("are finite, whole and within limits", () => {
    expect([0, 999].map(score)).toEqual([true, true]);
    // JSON can hold 1e999, which is read as Infinity.
    const wrong = [JSON.parse("1e999"), NaN, -1, 1000, 0.5, 2 ** 53, 1e300, "1", null, true];
    expect(wrong.map(score)).toEqual(wrong.map(() => false));
  });

  it("may be halves for points, and nothing finer", () => {
    const points = (p: number) =>
      adjustmentsBody.safeParse({ adjustments: [{ points: p, reason: "Late", stage: null }] })
        .success;
    expect([0.5, -2.5, 100].map(points)).toEqual([true, true, true]);
    expect([0, 0.1, 0.25, 100.5].map(points)).toEqual([false, false, false, false]);
  });
});

describe("start times", () => {
  it.each([
    ["2026-11-01T09:00:00Z", true],
    ["2026-11-01T09:00:00.000Z", true],
    ["2026-11-01T09:00:00+05:30", true],
    ["2026-11-01T09:00:00", false],
    ["2026-02-30T09:00:00Z", false],
    ["2026-11-01T09:00:00+25:00", false],
    ["2026-11-01", false],
    ["", false],
  ])("%s: %s", (startTime, valid) => {
    expect(scheduleBody.safeParse({ venues: ["A"], startTime, slotMinutes: 30 }).success).toBe(
      valid,
    );
  });
});

describe("stored data", () => {
  it("keeps its defaults", () => {
    expect(tournamentConfigSchema.parse({ format: "ROUND_ROBIN" })).toEqual({
      format: "ROUND_ROBIN",
      legs: 1,
      pointsForWin: 3,
      pointsForDraw: 1,
      pointsForLoss: 0,
      tiebreakers: expect.arrayContaining(["points", "goalDifference"]),
      thirdPlaceMatch: false,
      grandFinalReset: true,
      editPolicy: "RESET_DOWNSTREAM",
      walkoverScore: { winner: 3, loser: 0 },
    });
  });

  it("is the same after it is read again, without unknown keys", () => {
    const once = tournamentConfigSchema.parse({ ...custom, unknown: 1 });
    expect(once).not.toHaveProperty("unknown");
    expect(JSON.stringify(tournamentConfigSchema.parse(once))).toBe(JSON.stringify(once));
  });

  it("puts the keys of match details in one order, because they are compared as text", () => {
    const bonus = { away: 1, home: 2 };
    expect(JSON.stringify(matchDetailsSchema.parse({ withdrawal: true, bonus }))).toBe(
      '{"bonus":{"home":2,"away":1},"withdrawal":true}',
    );
  });
});

describe("messages people read", () => {
  it("are our own", () => {
    const config = { format: "ROUND_ROBIN" };
    expect(messages(createTournamentBody.safeParse({ name: " ", sport: "", config }))).toEqual([
      "Name is required",
      "Sport is required",
    ]);
    expect(messages(resultBody.safeParse({ homeScore: 1 }))).toEqual(["Enter both scores"]);
    expect(messages(addTeamsBody.safeParse({ names: [] }))).toEqual(["Add at least one team"]);
    expect(messages(tournamentConfigSchema.safeParse({ format: "GROUP_KNOCKOUT" }))).toEqual([
      "Groups + knockout needs `groups` and `advancePerGroup`",
    ]);
  });
});

describe("wrong input", () => {
  const odd = [
    undefined,
    null,
    "",
    "x",
    0,
    -1,
    0.5,
    1e300,
    NaN,
    true,
    [],
    [null],
    {},
    { type: "X" },
  ];
  type Path = (string | number)[];
  const paths = (value: unknown, path: Path = []): Path[] => [
    path,
    ...(value !== null && typeof value === "object"
      ? Object.entries(value).flatMap(([key, child]) => paths(child, [...path, key]))
      : []),
  ];
  const put = (value: unknown, [key, ...rest]: Path, x: unknown): unknown => {
    if (key === undefined) return x;
    const copy = (Array.isArray(value) ? [...value] : { ...(value as object) }) as never;
    copy[key as never] = put(copy[key as never], rest, x) as never;
    return copy;
  };

  // Our own checks run on what the library has read so far: none may fail on half a value.
  it("in any place is refused or read, and never ends in an exception", () => {
    const body = { name: "Cup", sport: "Go", config: custom };
    const innings = {
      quota: 120,
      home: { balls: 120, allOut: false },
      away: { balls: 60, allOut: true },
      target: { chasing: "home", runs: 100, balls: 60 },
    };
    const result = { homeScore: 1, awayScore: 0, bonus: { home: 1, away: 1 }, innings };
    let refused = 0;
    for (const [schema, valid] of [
      [createTournamentBody, body],
      [resultBody, result],
    ] as const) {
      expect(schema.safeParse(valid).success).toBe(true);
      for (const path of paths(valid))
        for (const x of odd) {
          const parsed = schema.safeParse(put(valid, path, x));
          if (!parsed.success) refused += Math.min(1, parsed.error.issues.length);
        }
    }
    expect(refused).toBeGreaterThan(500);
  });
});
