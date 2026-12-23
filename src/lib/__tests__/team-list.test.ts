import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { moveItem, nameProblem, parseTeamList, parseTeams } from "@/lib/team-list";

describe("parseTeamList", () => {
  it("splits on lines, commas and tabs and drops blanks", () => {
    expect(parseTeamList("Ants\n  Bees \n\nCats")).toEqual(["Ants", "Bees", "Cats"]);
    expect(parseTeamList("A, B\tC\r\nD")).toEqual(["A", "B", "C", "D"]);
    expect(parseTeamList("  \n ")).toEqual([]);
  });
});

describe("moveItem", () => {
  it("moves items and clamps the target", () => {
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 99)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b"], 5, 0)).toEqual(["a", "b"]);
  });

  it("property: always returns a permutation of the input", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer()),
        fc.integer({ min: -3, max: 30 }),
        fc.integer({ min: -3, max: 30 }),
        (xs, from, to) => {
          const out = moveItem(xs, from, to);
          expect([...out].sort()).toEqual([...xs].sort());
        },
      ),
    );
  });
});

describe("parseTeams", () => {
  it("reads a region and a rating after the name, in either order", () => {
    expect(
      parseTeams("Ants | North | 1500\nBees|1400|South\nCats |\n | North\n\nDogs, Eels"),
    ).toEqual([
      { name: "Ants", region: "North", rating: 1500 },
      { name: "Bees", region: "South", rating: 1400 },
      { name: "Cats" },
      { name: "Dogs" },
      { name: "Eels" },
    ]);
  });
});

describe("nameProblem", () => {
  it("accepts names up to the limit", () => {
    expect(nameProblem([{ name: "Ants" }, { name: "x".repeat(60) }])).toBeNull();
  });

  it("names the first that is too long, how many more there are, and the limit", () => {
    const long = { name: "y".repeat(61) };
    expect(nameProblem([{ name: "Ants" }, long])).toBe(
      `“${"y".repeat(24)}…” has 61 characters. A team name can have at most 60. Shorten it and add the teams again.`,
    );
    expect(nameProblem([long, long])).toContain("61 characters, and 1 more is too long.");
    expect(nameProblem([long, long, long])).toContain("and 2 more are too long.");
  });
});
