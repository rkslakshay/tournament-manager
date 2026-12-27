import { afterAll, beforeAll, expect, it } from "vitest";
import { slugOf, takedown } from "../../../scripts/takedown.mjs";
import { makeTournament } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

it("finds the tournament in any address of it", () => {
  for (const address of [
    "cup-1",
    "https://a.example/t/cup-1",
    "https://a.example/t/cup-1/admin?x#y",
  ])
    expect(slugOf(address)).toBe("cup-1");
});

it("shows first, and removes only the one it was told to", async () => {
  const one = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3);
  const two = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 3);
  const shown = await takedown(t.db, one.slug, false);
  expect(shown.text).toContain("T1, T2, T3");
  expect(await t.db.tournament.count()).toBe(2);
  expect((await takedown(t.db, `https://a.example/t/${one.slug}`, true)).ok).toBe(true);
  expect((await t.db.tournament.findMany()).map((x) => x.id)).toEqual([two.id]);
  expect(await t.db.match.count({ where: { id: { startsWith: one.id } } })).toBe(0);
  expect((await takedown(t.db, one.slug, true)).ok).toBe(false);
});
