import { describe, expect, it } from "vitest";
import { drawBracket, drawGroups, matchUp, type DrawTeam } from "../draw";
import { firstRoundPairs } from "../seeding";

const team = (i: number, region?: string): DrawTeam => ({ id: `s${i}`, region });
const field = (n: number, region?: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => team(i + 1, region?.(i + 1)));

describe("drawGroups", () => {
  it("snakes by seed", () => {
    expect(drawGroups(field(8), 2, { method: "SEEDED", seed: 1 })).toEqual([
      ["s1", "s4", "s5", "s8"],
      ["s2", "s3", "s6", "s7"],
    ]);
  });

  it("takes one team per pot and repeats for the same seed", () => {
    for (let seed = 0; seed < 50; seed++) {
      const groups = drawGroups(field(16), 4, { method: "POTS", seed });
      for (const group of groups) {
        const pots = group.map((id) => Math.ceil(Number(id.slice(1)) / 4));
        expect(pots).toEqual([1, 2, 3, 4]);
      }
      expect(drawGroups(field(16), 4, { method: "POTS", seed })).toEqual(groups);
    }
    expect(drawGroups(field(16), 4, { method: "POTS", seed: 1 })).not.toEqual(
      drawGroups(field(16), 4, { method: "POTS", seed: 2 }),
    );
  });

  it("keeps regions apart in every draw", () => {
    const teams = field(16, (i) => ["N", "S", "E", "W"][i % 4] as string);
    const regionOf = new Map(teams.map((t) => [t.id, t.region]));
    for (const method of ["POTS", "RANDOM"] as const) {
      for (let seed = 0; seed < 50; seed++) {
        for (const group of drawGroups(teams, 4, { method, seed, maxPerRegion: 1 })) {
          expect(new Set(group.map((id) => regionOf.get(id))).size).toBe(4);
        }
      }
    }
  });

  it("says so when the limit cannot be met", () => {
    const teams = field(8, () => "N");
    expect(() => drawGroups(teams, 2, { method: "RANDOM", seed: 1, maxPerRegion: 1 })).toThrow(
      /region/,
    );
  });

  it("handles uneven groups", () => {
    for (const method of ["SEEDED", "POTS", "RANDOM", "REGIONAL"] as const) {
      const groups = drawGroups(field(10), 3, { method, seed: 5 });
      expect(groups.map((g) => g.length).sort()).toEqual([3, 3, 4]);
      expect(new Set(groups.flat()).size).toBe(10);
    }
  });

  it("puts neighbours together when drawn by region", () => {
    const teams = field(8, (i) => (i % 2 ? "East" : "West"));
    expect(drawGroups(teams, 2, { method: "REGIONAL", seed: 1 })).toEqual([
      ["s1", "s3", "s5", "s7"],
      ["s2", "s4", "s6", "s8"],
    ]);
  });
});

describe("drawBracket", () => {
  it("protects the top two seeds and shuffles the rest in bands", () => {
    for (let seed = 0; seed < 30; seed++) {
      const order = drawBracket(field(16), { method: "POTS", seed });
      expect(order.slice(0, 2)).toEqual(["s1", "s2"]);
      expect(order.slice(2, 4).sort()).toEqual(["s3", "s4"]);
      expect(order.slice(4, 8).sort()).toEqual(["s5", "s6", "s7", "s8"]);
      expect(new Set(order).size).toBe(16);
    }
  });

  it("separates regions in round one where possible", () => {
    const teams = field(8, (i) => (i <= 4 ? "N" : "S"));
    const regionOf = new Map(teams.map((t) => [t.id, t.region]));
    const order = drawBracket(teams, { method: "RANDOM", seed: 9 });
    for (const [a, b] of firstRoundPairs(8)) {
      expect(regionOf.get(order[a - 1] as string)).not.toBe(
        regionOf.get(order[(b as number) - 1] as string),
      );
    }
    // One region only: no separation is possible, but the draw still happens.
    expect(
      drawBracket(
        field(4, () => "N"),
        { method: "RANDOM", seed: 1 },
      ),
    ).toHaveLength(4);
  });

  it("leaves seeded brackets alone", () => {
    expect(drawBracket(field(3), { method: "SEEDED", seed: 1 })).toEqual(["s1", "s2", "s3"]);
  });
});

describe("matchUp", () => {
  it("moves earlier choices to fit everyone, or gives up", () => {
    expect(matchUp(2, 2, (i, p) => i === 0 || p === 0)).toEqual([1, 0]);
    expect(matchUp(2, 2, (_, p) => p === 0)).toBeNull();
  });
});
