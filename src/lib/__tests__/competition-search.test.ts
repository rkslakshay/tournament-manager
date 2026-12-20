import { describe, expect, it } from "vitest";
import {
  filtersFromQuery,
  NO_FILTERS,
  queryFromFilters,
  search,
  type Filters,
} from "../competition-search";
import { COMPETITIONS } from "../competitions";

const find = (filters: Partial<Filters>) =>
  search(COMPETITIONS, { ...NO_FILTERS, ...filters }).map((c) => c.id);

describe("search", () => {
  it("finds names, short names, and names without their accents", () => {
    expect(find({ q: "premier league" })).toEqual(["premier-league", "indian-premier-league"]);
    expect(find({ q: "world" })[0]).toBe("world-curling-championships");
    expect(find({ q: "IPL" })).toEqual(["indian-premier-league"]);
    expect(find({ q: "brasileiro serie" })).toEqual(["brasileirao"]);
    expect(find({ q: "  " })).toHaveLength(COMPETITIONS.length);
    expect(find({ q: "quidditch" })).toEqual([]);
  });

  it("applies each filter alone", () => {
    for (const [key, value] of [
      ["sport", "Cricket"],
      ["region", "Oceania"],
      ["category", "International"],
      ["shape", "Conferences"],
    ] as const) {
      const found = search(COMPETITIONS, { ...NO_FILTERS, [key]: value });
      expect(found.length, key).toBeGreaterThan(0);
      expect(found.length, key).toBeLessThan(COMPETITIONS.length);
      expect(found.every((c) => c[key] === value)).toBe(true);
    }
    expect(find({ country: "India" })).toEqual([
      "indian-super-league",
      "indian-premier-league",
      "pro-kabaddi-league",
    ]);
    const verified = search(COMPETITIONS, { ...NO_FILTERS, verified: true });
    expect(verified.length).toBeGreaterThan(0);
    expect(verified.some((c) => c.status === "PARTIAL")).toBe(false);
  });

  it("applies filters together", () => {
    expect(find({ sport: "Cricket", country: "India" })).toEqual(["indian-premier-league"]);
    expect(find({ q: "cup", sport: "Cricket", region: "World", verified: true })).toEqual([
      "icc-t20-world-cup",
    ]);
    expect(find({ sport: "Tennis", shape: "League" })).toEqual([]);
  });

  it("keeps filters in the address", () => {
    const filters = { ...NO_FILTERS, q: "world cup", sport: "Cricket", verified: true };
    const query = queryFromFilters(filters);
    expect(query).toBe("q=world+cup&sport=Cricket&verified=1");
    expect(filtersFromQuery(new URLSearchParams(query))).toEqual(filters);
    expect(queryFromFilters(NO_FILTERS)).toBe("");
  });
});
