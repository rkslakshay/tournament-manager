import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPublicView } from "@/server/services/public-view";
import { decideSignUps, listSignUps, setSignUpOpen, signUp } from "@/server/services/sign-ups";
import { startTournament } from "@/server/services/start-tournament";
import { makeTournament } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

async function open(teams = 2) {
  const made = await makeTournament(t.db, { format: "ROUND_ROBIN" }, teams, { start: false });
  await setSignUpOpen(t.db, made.id, true);
  return made;
}
const names = async (id: string) => (await listSignUps(t.db, id)).map((s) => s.name);
const ids = async (id: string) => (await listSignUps(t.db, id)).map((s) => s.id);

describe("sign-up", () => {
  it("is closed until the organizer opens it", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 0, { start: false });
    const closed = { code: "INVALID_STATE" };
    await expect(signUp(t.db, slug, { name: "Ants" })).rejects.toMatchObject(closed);
    await setSignUpOpen(t.db, id, true);
    await signUp(t.db, slug, { name: "Ants" });
    await setSignUpOpen(t.db, id, false);
    await expect(signUp(t.db, slug, { name: "Bees" })).rejects.toMatchObject(closed);
    expect(await names(id)).toEqual(["Ants"]);
    await expect(signUp(t.db, "nowhere", { name: "Ants" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("shows nobody a team before it is accepted", async () => {
    const { id, slug } = await open();
    await signUp(t.db, slug, { name: "Secret Squad" });
    const view = await getPublicView(t.db, slug);
    expect(view.tournament.signUpOpen).toBe(true);
    expect(JSON.stringify(view)).not.toContain("Secret Squad");
    await decideSignUps(t.db, id, { ids: await ids(id), accept: true });
    expect((await getPublicView(t.db, slug)).teams.map((x) => [x.seed, x.name])).toEqual([
      [1, "T1"],
      [2, "T2"],
      [3, "Secret Squad"],
    ]);
    expect(await names(id)).toEqual([]);
  });

  it("refuses a name that plays or waits already, however it is written", async () => {
    const { slug } = await open();
    await signUp(t.db, slug, { name: "Ants" });
    for (const name of ["t1", " ANTS "])
      await expect(signUp(t.db, slug, { name })).rejects.toMatchObject({ code: "DUPLICATE" });
  });

  it("takes one of two teams that ask with the same name at once", async () => {
    const { id, slug } = await open();
    const results = await Promise.allSettled([
      signUp(t.db, slug, { name: "Ants" }),
      signUp(t.db, slug, { name: "Ants" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await names(id)).toEqual(["Ants"]);
  });

  it("takes in all the chosen teams or none", async () => {
    const { id, slug } = await open(127);
    await signUp(t.db, slug, { name: "Ants" });
    await signUp(t.db, slug, { name: "Bees" });
    const all = await ids(id);
    await expect(decideSignUps(t.db, id, { ids: all, accept: true })).rejects.toMatchObject({
      code: "VALIDATION",
    });
    expect(await names(id)).toHaveLength(2);
    await decideSignUps(t.db, id, { ids: all.slice(1), accept: false });
    await expect(decideSignUps(t.db, id, { ids: all, accept: true })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await names(id)).toEqual(["Ants"]);
  });

  it("answers only teams of its own tournament", async () => {
    const [one, two] = [await open(), await open()];
    await signUp(t.db, one.slug, { name: "Ants" });
    await expect(
      decideSignUps(t.db, two.id, { ids: await ids(one.id), accept: false }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await names(one.id)).toEqual(["Ants"]);
  });

  it("must be answered before the start, which closes it", async () => {
    const { id, slug } = await open();
    await signUp(t.db, slug, { name: "Ants" });
    await expect(startTournament(t.db, id)).rejects.toMatchObject({ code: "INVALID_STATE" });
    await decideSignUps(t.db, id, { ids: await ids(id), accept: true });
    await startTournament(t.db, id);
    expect((await getPublicView(t.db, slug)).tournament.signUpOpen).toBe(false);
    await expect(signUp(t.db, slug, { name: "Late" })).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
    await expect(setSignUpOpen(t.db, id, true)).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
});
