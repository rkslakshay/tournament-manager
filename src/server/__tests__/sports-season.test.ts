import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { designFromTemplate } from "@/lib/design-templates";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import { SPORTS } from "@/lib/sports";
import { DEFAULT_WIZARD_FORM, configFromForm, withSport } from "@/lib/wizard";
import { getPublicView } from "@/server/services/public-view";
import { recordResult } from "@/server/services/results";
import { makeTournament } from "./fixtures";
import { createTestDb, type TestDb } from "./test-db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t.cleanup());

const matches = (view: PublicView) => view.stages.flatMap((s) => s.matches);

/** The better seed wins, in the fewest games. */
async function play(id: string, view: PublicView, m: PublicMatch) {
  const seed = (teamId: string | null) => view.teams.find((x) => x.id === teamId)?.seed ?? 999;
  const score =
    seed(m.homeTeamId) < seed(m.awayTeamId) ? { home: 11, away: 4 } : { home: 4, away: 11 };
  const { overs } = view.tournament.rules;
  // Nobody is bowled out, so in cricket both sides bat all their overs.
  const all = { balls: (overs ?? 0) * 6, allOut: false };
  if (m.rule.type !== "BEST_OF")
    return recordResult(t.db, id, m.id, {
      homeScore: score.home,
      awayScore: score.away,
      ...(overs !== null && { innings: { quota: all.balls, home: all, away: all } }),
    });
  const needed = Math.ceil(m.rule.games / 2);
  return recordResult(t.db, id, m.id, { games: Array.from({ length: needed }, () => score) });
}

describe("a season in every sport, interrupted halfway", () => {
  it.each(SPORTS.map((s) => [s.name, s] as const))(
    "%s: goes on after a restart, and its usual points add up",
    async (name, sport) => {
      const config = configFromForm(
        withSport(
          {
            ...DEFAULT_WIZARD_FORM,
            format: "CUSTOM",
            custom: designFromTemplate("league-semis", 6),
          },
          name,
        ),
      );
      const { id, slug } = await makeTournament(t.db, config, 6);

      for (let played = 0; ; played += 1) {
        let view = await getPublicView(t.db, slug);
        const next = matches(view).find((m) => m.status === "SCHEDULED" || m.status === "LIVE");
        if (!next) break;
        if (played === 7) {
          // A series is under way when the server goes down.
          if (next.rule.type === "BEST_OF")
            await recordResult(t.db, id, next.id, { games: [{ home: 11, away: 4 }] });
          const before = await getPublicView(t.db, slug);
          await t.db.$disconnect();
          view = await getPublicView(t.db, slug);
          expect(view).toEqual(before);
        }
        await play(id, view, next);
      }

      const view = await getPublicView(t.db, slug);
      expect(view.tournament.status).toBe("COMPLETED");
      expect(view.teams.find((x) => x.id === view.championTeamId)?.name).toBe("T1");
      const table = view.stages[0]?.standings ?? [];
      expect(table.map((row) => view.teams.find((x) => x.id === row.teamId)?.name)).toEqual([
        "T1",
        "T2",
        "T3",
        "T4",
        "T5",
        "T6",
      ]);
      // T1 won all five matches, T6 lost all five, and nobody drew.
      expect(table[0]).toMatchObject({ won: 5, points: 5 * sport.points.win });
      // Losing 4-11 is close enough for a bonus point in rugby.
      const close = sport.bonus?.lossWithin?.points ?? 0;
      expect(table[5]).toMatchObject({ lost: 5, points: 5 * (sport.points.loss + close) });
    },
    60_000,
  );
});
