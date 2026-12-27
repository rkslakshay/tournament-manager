import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { backupSchema, restoreBody, type Backup } from "@/lib/backup";
import { designFromTemplate } from "@/lib/design-templates";
import type { PublicView } from "@/lib/public-view";
import type { TournamentConfigInput } from "@/lib/tournament-config";
import { loadAggregate } from "@/server/repositories/tournament-repository";
import { backUp, restoreBackup } from "@/server/services/backup";
import { listChanges } from "@/server/services/history";
import { getPublicView } from "@/server/services/public-view";
import { recordResult } from "@/server/services/results";
import { scheduleTournament } from "@/server/services/schedule";
import { signUp, setSignUpOpen } from "@/server/services/sign-ups";
import { addHelper } from "@/server/services/helpers";
import { makeTournament } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

/** Win for the home team in up to `count` open matches, as they become ready. */
async function play(id: string, count: number) {
  for (let i = 0; i < count; i++) {
    const { stages } = await loadAggregate(t.db, id);
    const next = stages
      .flatMap((s) => s.matches)
      .find((m) => m.status !== "FINISHED" && m.homeTeamId && m.awayTeamId);
    if (!next) return;
    await recordResult(t.db, id, next.id, { homeScore: 2, awayScore: 1 });
  }
}

/** The file as it comes back from a disk. */
const saved = async (id: string) =>
  backupSchema.parse(JSON.parse(JSON.stringify(await backUp(t.db, id))));
const restore = (backup: Backup, options: { name?: string; fresh?: boolean } = {}) =>
  restoreBackup(t.db, restoreBody.parse({ backup, ...options }));

/** The public page with ids told apart by what they belong to and not by their value. */
async function shown(slug: string, id: string) {
  const view: PublicView = await getPublicView(t.db, slug);
  const ids = new Map<string, string>([
    ...view.teams.map((x): [string, string] => [x.id, `team ${x.name}`]),
    ...view.venues.map((x): [string, string] => [x.id, `venue ${x.name}`]),
  ]);
  const { slug: _slug, createdAt: _createdAt, ...tournament } = view.tournament;
  return JSON.parse(JSON.stringify({ ...view, tournament }), (key, value: unknown) =>
    key === "version"
      ? 0
      : typeof value === "string"
        ? (ids.get(value) ?? value.replace(id, "ID"))
        : value,
  ) as unknown;
}

const formats: Array<[string, TournamentConfigInput, number]> = [
  ["a league", { format: "ROUND_ROBIN" }, 5],
  ["a cup", { format: "SINGLE_ELIM", thirdPlaceMatch: true }, 6],
  ["double elimination", { format: "DOUBLE_ELIM" }, 6],
  ["groups and a final", { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 2 }, 8],
  ["Swiss rounds", { format: "SWISS", swissRounds: 3 }, 8],
  ["an own format", { format: "CUSTOM", custom: designFromTemplate("groups-best-thirds", 24) }, 24],
];

describe("a backup", () => {
  it.each(formats)("brings back %s half way, and it can be played on", async (_, config, teams) => {
    const { id, slug } = await makeTournament(t.db, config, teams);
    if (config.format !== "SWISS")
      await scheduleTournament(t.db, id, {
        venues: ["Hall"],
        startTime: "2027-01-10T04:30:00Z",
        slotMinutes: 30,
        minRestSlots: 0,
      });
    await play(id, 5);
    const copy = await restore(await saved(id));
    expect(copy.slug).not.toBe(slug);
    expect(await shown(copy.slug, copy.tournament.id)).toEqual(await shown(slug, id));
    expect(await listChanges(t.db, copy.tournament.id)).toHaveLength(5);

    await play(id, 200);
    await play(copy.tournament.id, 200);
    const end = await shown(copy.slug, copy.tournament.id);
    expect(end).toMatchObject({ tournament: { status: "COMPLETED" } });
    expect(end).toEqual(await shown(slug, id));
  });

  it("holds no codes, helpers or waiting teams", async () => {
    const { id, slug, adminToken } = await makeTournament(t.db, { format: "ROUND_ROBIN" }, 2, {
      start: false,
    });
    await setSignUpOpen(t.db, id, true);
    await signUp(t.db, slug, { name: "Waiting Wasps" });
    const { token } = await addHelper(t.db, id, { name: "Helping Hana", role: "SCORER" });
    const { adminTokenHash } = await t.db.tournament.findUniqueOrThrow({ where: { id } });
    const text = JSON.stringify(await saved(id));
    for (const secret of [adminToken, adminTokenHash, token, slug, "Waiting", "Hana", "okenHash"])
      expect(text).not.toContain(secret);
  });

  it("starts again with the same teams and format, and nothing else", async () => {
    const { id } = await makeTournament(t.db, { format: "SWISS" }, 8);
    await play(id, 3);
    const { tournament, slug } = await restore(await saved(id), { fresh: true, name: "Next Year" });
    const view = await getPublicView(t.db, slug);
    expect(view).toMatchObject({
      tournament: { name: "Next Year", status: "REGISTRATION", format: "SWISS" },
      stages: [],
      venues: [],
    });
    expect(view.teams.map((x) => x.name)).toEqual(["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"]);
    expect(await listChanges(t.db, tournament.id)).toEqual([]);
  });

  it("can be restored where the original still is, and leaves that alone", async () => {
    const { id, slug } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 4);
    const before = await getPublicView(t.db, slug);
    const file = await saved(id);
    const [one, two] = [await restore(file), await restore(file)];
    await play(one.tournament.id, 9);
    expect(await getPublicView(t.db, slug)).toEqual(before);
    expect((await getPublicView(t.db, two.slug)).tournament.status).toBe("IN_PROGRESS");
  });
});

describe("a file that was changed", () => {
  const broken: Record<string, (b: Backup) => void> = {
    "a team twice": (b) => (b.teams[1]!.name = b.teams[0]!.name),
    "an id twice": (b) => (b.teams[1]!.id = b.teams[0]!.id),
    "a match of a stranger": (b) => (b.stages[0]!.matches[0]!.id = "someone-elses-match"),
    "an unknown team": (b) => (b.stages[0]!.matches[0]!.homeTeamId = "nobody"),
    "an unknown source": (b) =>
      (b.stages[0]!.matches[0]!.homeSource = { type: "winner", matchId: "nothing" }),
    "a match that waits for itself": (b) => {
      const last = b.stages[0]!.matches.at(-1)!;
      last.homeSource = { type: "winner", matchId: last.id };
    },
    "a team where a venue belongs": (b) => (b.stages[0]!.matches[0]!.venueId = b.teams[0]!.id),
    "a match where a team belongs": (b) =>
      (b.stages[0]!.matches[0]!.homeTeamId = b.stages[0]!.matches[1]!.id),
    "an unknown venue": (b) => (b.stages[0]!.matches[0]!.venueId = "nowhere"),
    "no matches": (b) => (b.stages = []),
    "matches before the start": (b) => (b.tournament.status = "REGISTRATION"),
  };
  it.each(Object.entries(broken))("is refused and leaves nothing: %s", async (_, change) => {
    const { id } = await makeTournament(t.db, { format: "SINGLE_ELIM" }, 4);
    const file = await saved(id);
    change(file);
    const count = () =>
      Promise.all([t.db.tournament.count(), t.db.team.count(), t.db.match.count()]);
    const before = await count();
    await expect(restore(file)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(await count()).toEqual(before);
  });

  it("is refused when it is of another version or something else", () => {
    for (const wrong of [{}, [], null, { podiumBackup: 2 }])
      expect(restoreBody.safeParse({ backup: wrong }).success).toBe(false);
  });
});
