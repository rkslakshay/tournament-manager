import { createRng } from "@/engine/random";
import { decideTie, type TieRule } from "@/engine/tie";
import type { Game } from "@/engine/types";
import { DEMO_TOURNAMENTS } from "@/lib/demo";
import { designFromTemplate } from "@/lib/design-templates";
import { isLeagueStageType, type TournamentConfigInput } from "@/lib/tournament-config";
import { configFromForm, DEFAULT_WIZARD_FORM, withSport } from "@/lib/wizard";
import type { Db } from "./db";
import { loadAggregate } from "./repositories/tournament-repository";
import { setMatchStatus } from "./services/match-status";
import { recordResult } from "./services/results";
import { scheduleTournament } from "./services/schedule";
import { tieRuleOf } from "./services/tables";
import { startTournament } from "./services/start-tournament";
import { addTeams } from "./services/teams";
import { createTournament } from "./services/tournaments";

interface DemoSpec {
  slug: string;
  name: string;
  sport: string;
  config: TournamentConfigInput;
  teams: string[];
  /** How many matches to play, in playing order. */
  playMatches: number;
  /** Mark the next open match as live. */
  oneLive: boolean;
}

const CLUBS = [
  "Red Lions",
  "Blue Sharks",
  "Green Eagles",
  "Black Wolves",
  "Golden Bears",
  "Silver Hawks",
  "Orange Tigers",
  "White Owls",
  "Purple Foxes",
  "Grey Falcons",
  "Scarlet Bulls",
  "Navy Dolphins",
  "Amber Panthers",
  "Teal Ravens",
  "Crimson Stags",
  "Ivory Cobras",
];

const SPECS: DemoSpec[] = [
  {
    slug: DEMO_TOURNAMENTS[0].slug,
    name: "City Sunday League",
    sport: "Football",
    config: { format: "ROUND_ROBIN" },
    teams: CLUBS.slice(0, 8),
    playMatches: 20,
    oneLive: true,
  },
  {
    slug: DEMO_TOURNAMENTS[1].slug,
    name: "Spring Knockout Cup",
    sport: "Basketball",
    config: { format: "SINGLE_ELIM", thirdPlaceMatch: true },
    teams: CLUBS.slice(0, 12),
    playMatches: 6,
    oneLive: true,
  },
  {
    slug: DEMO_TOURNAMENTS[2].slug,
    name: "Summer World Cup",
    sport: "Football",
    config: { format: "GROUP_KNOCKOUT", groups: 4, advancePerGroup: 2, thirdPlaceMatch: true },
    teams: CLUBS.slice(0, 16),
    playMatches: 28,
    oneLive: false,
  },
  {
    slug: DEMO_TOURNAMENTS[3].slug,
    name: "Autumn Rapid Open",
    sport: "Chess",
    config: { format: "SWISS", swissRounds: 4 },
    teams: CLUBS.slice(0, 10),
    playMatches: 15,
    oneLive: true,
  },
  {
    slug: DEMO_TOURNAMENTS[4].slug,
    name: "Monsoon Premier T20",
    sport: "Cricket",
    config: configFromForm({
      ...withSport(DEFAULT_WIZARD_FORM, "Cricket"),
      format: "CUSTOM",
      custom: designFromTemplate("page-playoffs", 8),
    }),
    teams: CLUBS.slice(0, 8),
    playMatches: 30,
    oneLive: true,
  },
  {
    slug: DEMO_TOURNAMENTS[5].slug,
    name: "Shuttle Open",
    sport: "Badminton",
    config: configFromForm(
      withSport(
        {
          ...DEFAULT_WIZARD_FORM,
          format: "CUSTOM",
          custom: designFromTemplate("swiss-knockout", 16),
        },
        "Badminton",
      ),
    ),
    teams: CLUBS,
    playMatches: 38,
    oneLive: false,
  },
];

export interface SeededDemo {
  slug: string;
  adminToken: string;
}

/**
 * Create the demo tournaments linked from the landing page, replacing any earlier copies.
 * Results are generated from a fixed seed so every run produces the same tournaments, and they
 * go through the real services, so brackets and standings are exactly what users would get.
 */
export async function seedDemo(
  db: Db,
  startTime = new Date("2026-06-06T10:00:00Z"),
): Promise<SeededDemo[]> {
  await db.tournament.deleteMany({ where: { slug: { in: SPECS.map((s) => s.slug) } } });
  const seeded: SeededDemo[] = [];
  for (const [i, spec] of SPECS.entries()) {
    seeded.push(await seedOne(db, spec, i + 1, startTime));
  }
  return seeded;
}

async function seedOne(db: Db, spec: DemoSpec, seed: number, startTime: Date): Promise<SeededDemo> {
  const { tournament, adminToken } = await createTournament(db, {
    name: spec.name,
    sport: spec.sport,
    config: spec.config,
  });
  await db.tournament.update({ where: { id: tournament.id }, data: { slug: spec.slug } });
  await addTeams(db, tournament.id, spec.teams);
  await startTournament(db, tournament.id);
  await scheduleTournament(db, tournament.id, {
    venues: ["Main Field", "Field 2"],
    startTime: startTime.toISOString(),
    slotMinutes: 60,
    minRestSlots: 0,
  });

  const random = createRng(seed);
  const score = () => Math.floor(random() * 4);
  for (let played = 0; played < spec.playMatches; played++) {
    const next = await nextOpenMatch(db, tournament.id);
    if (!next) break;
    if (next.rule.type === "BEST_OF") {
      const games: Game[] = [];
      do {
        const loser = 10 + Math.floor(random() * 10);
        games.push(random() < 0.6 ? { home: 21, away: loser } : { home: loser, away: 21 });
      } while (decideTie(next.rule, { games }, next.teams).state === "OPEN");
      await recordResult(db, tournament.id, next.id, { games });
      continue;
    }
    if (spec.sport === "Cricket") {
      // Rain takes the sixth match, so the table shows how that counts.
      const result = played === 5 ? { decidedBy: "NO_RESULT" as const } : twentyOvers(random);
      await recordResult(db, tournament.id, next.id, result);
      continue;
    }
    let home = score();
    let away = score();
    if (!next.allowsDraws && home === away) home += 1;
    if (random() < 0.15) [home, away] = [away, home];
    await recordResult(db, tournament.id, next.id, {
      homeScore: home,
      awayScore: away,
    });
  }
  if (spec.oneLive) {
    const next = await nextOpenMatch(db, tournament.id);
    if (next) await setMatchStatus(db, tournament.id, next.id, { status: "LIVE" });
  }
  return { slug: spec.slug, adminToken };
}

/** A T20 score sheet: the home side bats first, and the others chase it down or fall short. */
function twentyOvers(random: () => number) {
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const quota = 120;
  const collapse = random() < 0.25;
  const homeScore = collapse ? int(105, 140) : int(140, 205);
  const chased = random() < 0.5;
  const allOut = !chased && random() < 0.4;
  return {
    homeScore,
    awayScore: chased ? homeScore + int(1, 5) : homeScore - int(2, 38),
    innings: {
      quota,
      home: { balls: collapse ? int(100, 119) : quota, allOut: collapse },
      away: { balls: chased || allOut ? int(92, 119) : quota, allOut },
    },
  };
}

interface OpenMatch {
  id: string;
  allowsDraws: boolean;
  rule: TieRule;
  teams: { homeTeamId: string; awayTeamId: string };
}

/** The next match to play in a realistic order. */
async function nextOpenMatch(db: Db, tournamentId: string): Promise<OpenMatch | null> {
  const { tournament, stages } = await loadAggregate(db, tournamentId);
  const { config } = tournament;
  const open = stages.flatMap((stage) => {
    const league = isLeagueStageType(stage.type);
    const before = config.custom?.stages.findIndex((s) => s.id === stage.specId) ?? 0;
    return stage.matches
      .filter((m) => m.status === "SCHEDULED")
      .map((m) => ({
        id: m.id,
        at: m.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
        round: m.round,
        // League stages first, then knockout rounds in order, each by kick-off time.
        phase: before * 100 + (league ? 0 : m.round),
        allowsDraws: league && config.allowDraws !== false,
        rule: tieRuleOf(m, stage, config),
        teams: { homeTeamId: m.homeTeamId as string, awayTeamId: m.awayTeamId as string },
      }));
  });
  open.sort((a, b) => a.phase - b.phase || a.at - b.at || a.round - b.round);
  return open[0] ?? null;
}
