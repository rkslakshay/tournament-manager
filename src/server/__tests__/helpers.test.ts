import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { claimedRole, mayDo } from "@/lib/roles";
import { hashToken } from "@/server/security";
import {
  addHelper,
  identify,
  listHelpers,
  MAX_HELPERS,
  removeHelper,
} from "@/server/services/helpers";
import { listChanges } from "@/server/services/history";
import { recordResult } from "@/server/services/results";
import { activateAdminLink, prepareAdminLink } from "@/server/services/tournaments";
import { makeTournament } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const refused = { code: "UNAUTHORIZED" };
const make = () => makeTournament(t.db, { format: "ROUND_ROBIN" }, 4);

describe("roles", () => {
  it("each include those below them", () => {
    expect(mayDo("OWNER", "SCORER")).toBe(true);
    expect(mayDo("ORGANIZER", "ORGANIZER")).toBe(true);
    expect(mayDo("ORGANIZER", "OWNER")).toBe(false);
    expect(mayDo("SCORER", "ORGANIZER")).toBe(false);
  });
});

describe("helpers", () => {
  it("get a code of their own, stored only as a hash", async () => {
    const { id, slug, adminToken } = await make();
    const { helper, token } = await addHelper(t.db, id, { name: " Sam ", role: "SCORER" });
    expect(token).toMatch(/^scorer\.[\w-]{43}$/);
    expect(claimedRole(token)).toBe("SCORER");
    expect(claimedRole(adminToken)).toBe("OWNER");
    const row = await t.db.helper.findUniqueOrThrow({ where: { id: helper.id } });
    expect(row).toMatchObject({ name: "Sam", tokenHash: hashToken(token) });
    expect(JSON.stringify([row, await listHelpers(t.db, id)])).not.toContain(token);
    expect(await identify(t.db, slug, token)).toEqual({
      admin: { id, helper: { id: helper.id, name: "Sam", role: "SCORER" } },
      role: "SCORER",
    });
    expect((await identify(t.db, slug, adminToken)).role).toBe("OWNER");
  });

  it("have the role in the database, whatever their code claims", async () => {
    const { id, slug } = await make();
    const { token } = await addHelper(t.db, id, { name: "Sam", role: "SCORER" });
    const other = await make();
    for (const wrong of [token.replace("scorer", "organizer"), token.slice(7), `${token}x`])
      await expect(identify(t.db, slug, wrong)).rejects.toMatchObject(refused);
    await expect(identify(t.db, other.slug, token)).rejects.toMatchObject(refused);
  });

  it("are named in the history, and stay in it after they left", async () => {
    const { id, slug } = await make();
    const { helper, token } = await addHelper(t.db, id, { name: "Sam", role: "SCORER" });
    const { admin } = await identify(t.db, slug, token);
    await recordResult(t.db, admin, `${id}-rr-r1m1`, { homeScore: 1, awayScore: 0 });
    await recordResult(t.db, id, `${id}-rr-r1m2`, { homeScore: 1, awayScore: 0 });
    await removeHelper(t.db, id, helper.id);
    expect((await listChanges(t.db, id)).map((c) => c.by).sort()).toEqual(["Sam", null].sort());
  });

  it("stop at once when removed, also with a change that was already let in", async () => {
    const { id, slug } = await make();
    const { helper, token } = await addHelper(t.db, id, { name: "Sam", role: "ORGANIZER" });
    const { admin } = await identify(t.db, slug, token);
    await removeHelper(t.db, id, helper.id);
    await expect(identify(t.db, slug, token)).rejects.toMatchObject(refused);
    await expect(
      recordResult(t.db, admin, `${id}-rr-r1m1`, { homeScore: 1, awayScore: 0 }),
    ).rejects.toMatchObject(refused);
    expect(await listChanges(t.db, id)).toEqual([]);
  });

  it("never get the link of the owner", async () => {
    const { id, slug } = await make();
    const { token } = await addHelper(t.db, id, { name: "Sam", role: "ORGANIZER" });
    const { admin } = await identify(t.db, slug, token);
    await expect(prepareAdminLink(t.db, admin)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await t.db.tournament.findUnique({ where: { id } })).toMatchObject({
      pendingTokenHash: null,
    });
  });

  it("keep their links when the owner replaces the admin link", async () => {
    const { id, slug, adminToken } = await make();
    const { token } = await addHelper(t.db, id, { name: "Sam", role: "SCORER" });
    await activateAdminLink(t.db, slug, await prepareAdminLink(t.db, id));
    await expect(identify(t.db, slug, adminToken)).rejects.toMatchObject(refused);
    expect((await identify(t.db, slug, token)).role).toBe("SCORER");
  });

  it("are limited in number, and only removed from their own tournament", async () => {
    const { id } = await make();
    const other = await make();
    const { helper } = await addHelper(t.db, id, { name: "H0", role: "SCORER" });
    await expect(removeHelper(t.db, other.id, helper.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    for (let i = 1; i < MAX_HELPERS; i++)
      await addHelper(t.db, id, { name: `H${i}`, role: "SCORER" });
    await expect(addHelper(t.db, id, { name: "More", role: "SCORER" })).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });
});
