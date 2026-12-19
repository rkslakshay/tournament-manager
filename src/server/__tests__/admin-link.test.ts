import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  activateAdminLink,
  authorizeAdmin,
  createTournament,
  prepareAdminLink,
} from "@/server/services/tournaments";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const make = () =>
  createTournament(t.db, { name: "Rotate", sport: "Chess", config: { format: "ROUND_ROBIN" } });
const refused = { code: "UNAUTHORIZED" };

describe("replacing the admin link", () => {
  it("changes nothing until the new code is activated, then stops the old one", async () => {
    const { slug, tournament, adminToken: old } = await make();
    const next = await prepareAdminLink(t.db, tournament.id);
    expect(next).toMatch(/^[\w-]{43}$/);
    expect(next).not.toBe(old);
    await expect(authorizeAdmin(t.db, slug, old)).resolves.toMatchObject({ slug });
    await expect(authorizeAdmin(t.db, slug, next)).rejects.toMatchObject(refused);

    await activateAdminLink(t.db, slug, next);
    await expect(authorizeAdmin(t.db, slug, next)).resolves.toMatchObject({ slug });
    await expect(authorizeAdmin(t.db, slug, old)).rejects.toMatchObject(refused);
    await expect(activateAdminLink(t.db, slug, old)).rejects.toMatchObject(refused);
  });

  it("can be activated again after a lost reply, so a bad connection locks nobody out", async () => {
    const { slug, tournament } = await make();
    const next = await prepareAdminLink(t.db, tournament.id);
    await activateAdminLink(t.db, slug, next);
    await activateAdminLink(t.db, slug, next);
    await expect(authorizeAdmin(t.db, slug, next)).resolves.toMatchObject({ slug });
  });

  it("stops every earlier code, and only the latest prepared one can be activated", async () => {
    const { slug, tournament, adminToken } = await make();
    const abandoned = await prepareAdminLink(t.db, tournament.id);
    const second = await prepareAdminLink(t.db, tournament.id);
    await expect(activateAdminLink(t.db, slug, abandoned)).rejects.toMatchObject(refused);
    await activateAdminLink(t.db, slug, second);
    const third = await prepareAdminLink(t.db, tournament.id);
    await activateAdminLink(t.db, slug, third);
    for (const dead of [adminToken, abandoned, second]) {
      await expect(authorizeAdmin(t.db, slug, dead)).rejects.toMatchObject(refused);
      await expect(activateAdminLink(t.db, slug, dead)).rejects.toMatchObject(refused);
    }
  });

  it("stores only fingerprints, and refuses codes of other tournaments or none", async () => {
    const a = await make();
    const b = await make();
    const next = await prepareAdminLink(t.db, a.tournament.id);
    const row = await t.db.tournament.findUniqueOrThrow({ where: { slug: a.slug } });
    expect(JSON.stringify(row)).not.toContain(next);
    await expect(activateAdminLink(t.db, b.slug, next)).rejects.toMatchObject(refused);
    for (const bad of [null, "", "x"])
      await expect(activateAdminLink(t.db, a.slug, bad)).rejects.toMatchObject(refused);
    await expect(activateAdminLink(t.db, "no-such", next)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("lets exactly one of two racing replacements win", async () => {
    const { slug, tournament } = await make();
    const first = await prepareAdminLink(t.db, tournament.id);
    const second = await prepareAdminLink(t.db, tournament.id);
    const results = await Promise.allSettled([
      activateAdminLink(t.db, slug, first),
      activateAdminLink(t.db, slug, second),
    ]);
    expect(results.map((r) => r.status)).toEqual(["rejected", "fulfilled"]);
  });
});
