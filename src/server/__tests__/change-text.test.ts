import { afterAll, beforeAll, expect, it } from "vitest";
import { changeTitle, effectLines } from "@/lib/change-text";
import type { PublicView } from "@/lib/public-view";
import { listChanges } from "@/server/services/history";
import { getPublicView } from "@/server/services/public-view";
import {
  clearResult,
  forfeitMatch,
  recordResult,
  setAdjustments,
  setWithdrawn,
} from "@/server/services/results";
import { makeTournament, matchesOf, teamIds } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

it("tells the history of a tournament in plain words", async () => {
  const { id, slug } = await makeTournament(t.db, { format: "SWISS", swissRounds: 1 }, 2);
  const { T1, T2 } = await teamIds(t.db, id);
  const match = Object.values(await matchesOf(t.db, id))[0]!;
  const oneAtHome = match.homeTeamId === T1;
  await recordResult(t.db, id, match.id, {
    homeScore: oneAtHome ? 2 : 1,
    awayScore: oneAtHome ? 1 : 2,
  });
  await recordResult(t.db, id, match.id, {
    homeScore: oneAtHome ? 0 : 1,
    awayScore: oneAtHome ? 1 : 0,
  });
  await forfeitMatch(t.db, id, match.id, { teamId: T2! });
  await clearResult(t.db, id, match.id, { expectedVersion: 3 });
  const deduction = { points: -1.5, reason: "Late", stage: null };
  await setAdjustments(t.db, id, T1!, { adjustments: [deduction] });
  await setAdjustments(t.db, id, T1!, { adjustments: [] });
  await setWithdrawn(t.db, id, T2!, { withdrawn: true });
  await setWithdrawn(t.db, id, T2!, { withdrawn: false });

  const view = await getPublicView(t.db, slug);
  const history = (await listChanges(t.db, id)).reverse();
  const vs = oneAtHome ? "T1 vs T2" : "T2 vs T1";
  const [won, lost, walkover] = oneAtHome ? ["2–1", "0–1", "3–0"] : ["1–2", "1–0", "0–3"];
  expect(history.map((c) => changeTitle(view, c))).toEqual([
    `${vs}: ${won}`,
    `Corrected ${vs} from ${won} to ${lost}`,
    `Corrected ${vs} from ${lost} to ${walkover} (walkover for T1)`,
    `Cleared ${vs}, it was ${walkover} (walkover for T1)`,
    "T1: −1.5 points (Late)",
    "T1: no points added or taken away any more",
    "T2 withdrew",
    "T2 is back in",
  ]);
  expect(effectLines(view, history[1]!.detail.effects!)).toEqual([
    "Swiss: T2 from 2nd to 1st, T1 from 1st to 2nd",
    "Champion: T2 instead of T1",
  ]);
});

it("names the places that other teams take", async () => {
  const { id, slug } = await makeTournament(
    t.db,
    { format: "GROUP_KNOCKOUT", groups: 2, advancePerGroup: 1 },
    4,
  );
  const { T1, T4 } = await teamIds(t.db, id);
  const view: PublicView = await getPublicView(t.db, slug);
  const final = view.stages.at(-1)!.matches[0]!;
  expect(
    effectLines(view, {
      tables: [],
      slots: [
        { matchId: final.id, from: T1!, to: T4! },
        { matchId: final.id, from: T4!, to: null },
      ],
      removed: 2,
      champion: { from: T1!, to: null },
    }),
  ).toEqual([
    "Final: T4 instead of T1",
    "Final: T4 no longer, the place is open again",
    "2 matches of later rounds paired again",
    "T1 is no longer the champion",
  ]);
});
