import { afterAll, beforeAll, expect, it } from "vitest";
import { newAdminLink } from "../../../scripts/new-admin-link.mjs";
import { slugOf, takedown } from "../../../scripts/takedown.mjs";
import { addHelper, identify } from "@/server/services/helpers";
import { activateAdminLink, prepareAdminLink } from "@/server/services/tournaments";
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

it("gives a new admin link, and only then stops the old one", async () => {
  const { id, slug, adminToken } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
  const other = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2);
  const { token: helper } = await addHelper(t.db, id, { name: "Sam", role: "SCORER" });
  const prepared = await prepareAdminLink(t.db, id);
  const address = `https://a.example/t/${slug}`;

  expect((await newAdminLink(t.db, slug, true)).ok).toBe(false);
  expect((await newAdminLink(t.db, address, false)).text).not.toContain("token=");
  expect((await identify(t.db, slug, adminToken)).role).toBe("OWNER");

  const { text } = await newAdminLink(t.db, address, true);
  const [, code = ""] = text.match(/a\.example\/t\/[^/]+\/admin#token=([\w-]{43})$/) ?? [];
  expect((await identify(t.db, slug, code)).role).toBe("OWNER");
  expect((await identify(t.db, slug, helper)).role).toBe("SCORER");
  await expect(identify(t.db, slug, adminToken)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(activateAdminLink(t.db, slug, prepared)).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  expect((await identify(t.db, other.slug, other.adminToken)).role).toBe("OWNER");
});
