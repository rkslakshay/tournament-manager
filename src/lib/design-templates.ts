import type { Design, Entry, StageSpec } from "@/engine/design";
import { bracketSize } from "@/engine/seeding";
import { defaultSwissRounds } from "@/engine/swiss";
import { newStage } from "./design-schema";
import { MAX_TEAMS } from "./tournament-config";

export interface DesignTemplate {
  id: string;
  name: string;
  description: string;
  /** A competition with this shape, from docs/RESEARCH_CATALOGUE.md or general knowledge. */
  like: string;
  minTeams: number;
  /** A team count it suits well, used until the organizer says how many there are. */
  typicalTeams: number;
  stages: (teams: number) => StageSpec[];
}

const everyone: Entry[] = [{ from: "SEEDS", first: 1, last: null }];
const places = (stage: string, first: number, last = first): Entry => ({
  from: "PLACES",
  stage,
  first,
  last,
});
/** Largest power of two that is at most `n`. */
const powerOfTwoIn = (n: number) =>
  bracketSize(Math.max(2, n)) > n ? bracketSize(n) / 2 : bracketSize(n);

export const DESIGN_TEMPLATES: readonly DesignTemplate[] = [
  {
    id: "groups-best-thirds",
    name: "Groups and best third places",
    description:
      "Groups of about four. The top two go through, and the best third-placed teams fill the knockout.",
    like: "FIFA World Cup",
    minTeams: 12,
    typicalTeams: 24,
    stages: (teams) => {
      const groups = Math.max(3, Math.round(teams / 4));
      const through = Math.min(groups * 3 - 1, bracketSize(groups * 2));
      const thirds = Math.min(
        groups - 1,
        through - groups * 2,
        Math.floor(teams / groups) >= 3 ? groups : 0,
      );
      return [
        newStage("s1", {
          name: "Group stage",
          kind: "LEAGUE",
          groups,
          entries: everyone,
          draw: "POTS",
        }),
        newStage("s2", {
          name: "Knockout",
          kind: "KNOCKOUT",
          thirdPlaceMatch: true,
          entries: [
            places("s1", 1, 2),
            ...(thirds > 0
              ? [{ from: "BEST", stage: "s1", place: 3, count: thirds } as const]
              : []),
          ],
        }),
      ];
    },
  },
  {
    id: "league-semis",
    name: "League, then semi-finals",
    description: "Everyone plays everyone. The top four meet in semi-finals and a final.",
    like: "Many national leagues",
    minTeams: 5,
    typicalTeams: 8,
    stages: () => [
      newStage("s1", { name: "League", kind: "LEAGUE", entries: everyone }),
      newStage("s2", { name: "Play-offs", kind: "KNOCKOUT", entries: [places("s1", 1, 4)] }),
    ],
  },
  {
    id: "page-playoffs",
    name: "League with a second chance",
    description:
      "The top two of the league play for the final, and the loser gets another chance against the winner of third against fourth.",
    like: "Indian Premier League",
    minTeams: 5,
    typicalTeams: 10,
    stages: () => [
      newStage("s1", { name: "League", kind: "LEAGUE", entries: everyone }),
      newStage("s2", { name: "Qualifier 1", kind: "KNOCKOUT", entries: [places("s1", 1, 2)] }),
      newStage("s3", { name: "Eliminator", kind: "KNOCKOUT", entries: [places("s1", 3, 4)] }),
      newStage("s4", {
        name: "Qualifier 2",
        kind: "KNOCKOUT",
        entries: [places("s2", 2), places("s3", 1)],
      }),
      newStage("s5", {
        name: "Final",
        kind: "KNOCKOUT",
        entries: [places("s2", 1), places("s4", 1)],
      }),
    ],
  },
  {
    id: "stepladder",
    name: "Stepladder finals",
    description:
      "Fourth plays third, the winner plays second, and the winner of that plays the league leader for the title.",
    like: "Ten-pin bowling finals",
    minTeams: 5,
    typicalTeams: 8,
    stages: () => [
      newStage("s1", { name: "League", kind: "LEAGUE", entries: everyone }),
      newStage("s2", { name: "First step", kind: "KNOCKOUT", entries: [places("s1", 3, 4)] }),
      newStage("s3", {
        name: "Second step",
        kind: "KNOCKOUT",
        entries: [places("s1", 2), places("s2", 1)],
      }),
      newStage("s4", {
        name: "Final",
        kind: "KNOCKOUT",
        entries: [places("s1", 1), places("s3", 1)],
      }),
    ],
  },
  {
    id: "split-league",
    name: "Split league",
    description:
      "After one round of matches the table splits in half. Points are kept, and each half plays on for the title or for survival.",
    like: "Scottish Premiership",
    minTeams: 6,
    typicalTeams: 12,
    stages: (teams) => {
      const top = Math.ceil(teams / 2);
      return [
        newStage("s1", { name: "First phase", kind: "LEAGUE", entries: everyone }),
        newStage("s2", {
          name: "Bottom half",
          kind: "LEAGUE",
          carryOver: "ALL",
          entries: [places("s1", top + 1, teams)],
          zones: [{ name: "Relegation", first: teams - top, last: teams - top, tone: "DOWN" }],
        }),
        newStage("s3", {
          name: "Top half",
          kind: "LEAGUE",
          carryOver: "ALL",
          entries: [places("s1", 1, top)],
        }),
      ];
    },
  },
  {
    id: "swiss-knockout",
    name: "Swiss, then knockout",
    description:
      "A few rounds against opponents on the same score, then a best-of-three knockout for the best. Suits large fields and short events.",
    like: "Counter-Strike Majors",
    minTeams: 8,
    typicalTeams: 16,
    stages: (teams) => {
      const through = powerOfTwoIn(Math.floor(teams / 2));
      return [
        newStage("s1", {
          name: "Swiss stage",
          kind: "SWISS",
          entries: everyone,
          rounds: defaultSwissRounds(teams),
        }),
        newStage("s2", {
          name: "Play-offs",
          kind: "KNOCKOUT",
          tie: { type: "BEST_OF", games: 3 },
          entries: [places("s1", 1, through)],
        }),
      ];
    },
  },
  {
    id: "swiss-record",
    name: "Swiss until three wins or three losses",
    description:
      "A team is through after three wins and out after three losses, so nobody plays more than five. Every match needs a winner.",
    like: "Counter-Strike Majors",
    minTeams: 8,
    typicalTeams: 16,
    stages: (teams) => [
      newStage("s1", {
        name: "Swiss stage",
        kind: "SWISS",
        entries: everyone,
        rounds: 5,
        ending: { type: "RECORD", wins: 3, losses: 3 },
      }),
      newStage("s2", {
        name: "Play-offs",
        kind: "KNOCKOUT",
        tie: { type: "BEST_OF", games: 3 },
        entries: [places("s1", 1, powerOfTwoIn(Math.floor(teams / 2)))],
      }),
    ],
  },
  {
    id: "divisions",
    name: "Divisions",
    description:
      "The strongest teams in the first division, the next in the second, and so on. Every division has its own table and winner.",
    like: "Club leagues of any sport",
    minTeams: 6,
    typicalTeams: 16,
    stages: (teams) => {
      const groups = Math.max(2, Math.round(teams / 8));
      return [
        newStage("s1", {
          name: "Season",
          kind: "LEAGUE",
          groups,
          legs: 2,
          draw: "BLOCKS",
          groupNames: Array.from({ length: groups }, (_, i) => `Division ${i + 1}`),
          separateWinners: true,
          entries: everyone,
        }),
      ];
    },
  },
  {
    id: "conferences",
    name: "Conferences and wild cards",
    description:
      "Two conferences whose teams also meet each other. The top three of each go through, and the next best two from either.",
    like: "North American leagues",
    minTeams: 10,
    typicalTeams: 12,
    stages: () => [
      newStage("s1", {
        name: "Season",
        kind: "LEAGUE",
        groups: 2,
        legs: 2,
        crossLegs: 1,
        groupNames: ["East", "West"],
        overallTable: true,
        entries: everyone,
      }),
      newStage("s2", {
        name: "Play-offs",
        kind: "KNOCKOUT",
        entries: [
          places("s1", 1, 3),
          { from: "BEST", stage: "s1", place: 4, count: 2, orLower: true },
        ],
      }),
    ],
  },
  {
    id: "league-phase",
    name: "League phase and play-off round",
    description:
      "One table, a limited number of matches each. The top go straight to the knockout, the next group plays two-legged ties to join them.",
    like: "UEFA Champions League",
    minTeams: 12,
    typicalTeams: 36,
    stages: (teams) => {
      const bracket = powerOfTwoIn(Math.floor(teams / 2));
      const legs = { type: "TWO_LEGS", awayGoals: false } as const;
      return [
        newStage("s1", {
          name: "League phase",
          kind: "SWISS",
          entries: everyone,
          rounds: Math.min(8, teams - 1),
        }),
        newStage("s2", {
          name: "Play-off round",
          kind: "KNOCKOUT",
          tie: legs,
          survivors: bracket / 2,
          entries: [places("s1", bracket / 2 + 1, bracket / 2 + bracket)],
        }),
        newStage("s3", {
          name: "Knockout",
          kind: "KNOCKOUT",
          tie: legs,
          finalTie: { type: "SINGLE" },
          entries: [places("s1", 1, bracket / 2), places("s2", 1, bracket / 2)],
        }),
      ];
    },
  },
  {
    id: "qualifying-groups",
    name: "Qualifying round, groups, knockout",
    description:
      "The strongest half waits while the others play a qualifying round. Then groups, then a knockout.",
    like: "Many continental cups",
    minTeams: 12,
    typicalTeams: 24,
    stages: (teams) => {
      const direct = Math.ceil(teams / 2);
      const qualifiers = Math.floor((teams - direct) / 2);
      const groups = Math.max(2, powerOfTwoIn(Math.floor((direct + qualifiers) / 4)));
      return [
        newStage("s1", {
          name: "Qualifying round",
          kind: "KNOCKOUT",
          survivors: qualifiers,
          entries: [{ from: "SEEDS", first: direct + 1, last: null }],
        }),
        newStage("s2", {
          name: "Group stage",
          kind: "LEAGUE",
          groups,
          entries: [{ from: "SEEDS", first: 1, last: direct }, places("s1", 1, qualifiers)],
        }),
        newStage("s3", { name: "Knockout", kind: "KNOCKOUT", entries: [places("s2", 1, 2)] }),
      ];
    },
  },
  {
    id: "cup-and-plate",
    name: "Cup and plate",
    description:
      "After the groups everyone plays on: the top two for the cup, the rest for the plate. Nobody goes home early.",
    like: "Rugby sevens and school events",
    minTeams: 8,
    typicalTeams: 16,
    stages: (teams) => {
      const groups = Math.max(2, powerOfTwoIn(Math.floor(teams / 4)));
      return [
        newStage("s1", { name: "Pools", kind: "LEAGUE", groups, entries: everyone }),
        newStage("s2", {
          name: "Plate",
          kind: "KNOCKOUT",
          entries: [places("s1", 3, Math.floor(teams / groups))],
        }),
        newStage("s3", {
          name: "Cup",
          kind: "KNOCKOUT",
          thirdPlaceMatch: true,
          entries: [places("s1", 1, 2)],
        }),
      ];
    },
  },
  {
    id: "regional-series",
    name: "Regional divisions and series",
    description:
      "Two divisions by region, home and away. The top four of each meet in best-of-seven series.",
    like: "North American leagues",
    minTeams: 8,
    typicalTeams: 12,
    stages: () => [
      newStage("s1", {
        name: "Season",
        kind: "LEAGUE",
        groups: 2,
        legs: 2,
        draw: "REGIONAL",
        entries: everyone,
      }),
      newStage("s2", {
        name: "Play-offs",
        kind: "KNOCKOUT",
        tie: { type: "BEST_OF", games: 7 },
        entries: [places("s1", 1, 4)],
      }),
    ],
  },
  {
    id: "groups-double",
    name: "Groups, then double elimination",
    description:
      "Groups decide the seeding. In the final bracket a team is out only after losing twice.",
    like: "Esports finals",
    minTeams: 8,
    typicalTeams: 16,
    stages: (teams) => {
      const groups = Math.max(2, powerOfTwoIn(Math.floor(teams / 4)));
      return [
        newStage("s1", { name: "Group stage", kind: "LEAGUE", groups, entries: everyone }),
        newStage("s2", {
          name: "Final bracket",
          kind: "DOUBLE_ELIM",
          tie: { type: "BEST_OF", games: 3 },
          entries: [places("s1", 1, 2)],
        }),
      ];
    },
  },
  {
    id: "promotion-league",
    name: "League with promotion and relegation",
    description:
      "Home and away. The table marks who goes up and who goes down when the season ends.",
    like: "Football divisions",
    minTeams: 6,
    typicalTeams: 12,
    stages: (teams) => [
      newStage("s1", {
        name: "League",
        kind: "LEAGUE",
        legs: 2,
        entries: everyone,
        zones: [
          { name: "Promotion", first: 1, last: 2, tone: "UP" },
          { name: "Relegation", first: teams - 1, last: teams, tone: "DOWN" },
        ],
      }),
    ],
  },
];

/**
 * A template made for a number of teams.
 *
 * @example
 * designFromTemplate("league-semis", 8).stages.length; // 2
 */
export function designFromTemplate(id: string, teams: number): Design {
  const template = DESIGN_TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error(`Unknown template ${id}`);
  return { stages: template.stages(teams), drawSeed: 1 };
}

/** Everything that makes a design what it is, except how matches are decided. */
function shapeOf(design: Design): string {
  return JSON.stringify(
    design.stages.map((s) => [
      ...[s.id, s.name, s.kind, s.entries, s.draw, s.maxPerRegion ?? null, s.groups, s.legs],
      ...[s.carryOver, s.zones, s.rounds, s.survivors, s.thirdPlaceMatch, s.grandFinalReset],
      ...[s.groupNames ?? [], s.crossLegs ?? 0, s.overallTable ?? false],
      s.extraMeetings ?? 0,
      ...[s.separateWinners ?? false, s.ending ?? null],
    ]),
  );
}

/**
 * Stages that `make` made for another number of teams, made again for `teams`. Keeps how matches
 * are decided. Null when they already fit, or when they were changed by hand.
 */
export function remake(
  design: Design,
  teams: number,
  make: (teams: number) => StageSpec[],
  [min, max]: readonly [min: number, max: number],
): Design | null {
  if (!Number.isInteger(teams) || teams < min || teams > max) return null;
  const shape = shapeOf(design);
  const stages = make(teams);
  if (stages.length !== design.stages.length || shapeOf({ ...design, stages }) === shape)
    return null;
  for (let n = min; n <= max; n++) {
    if (shapeOf({ ...design, stages: make(n) }) !== shape) continue;
    return {
      ...design,
      stages: stages.map((s, i) => {
        const { tie, finalTie } = design.stages[i] as StageSpec;
        return { ...s, tie, finalTie };
      }),
    };
  }
  return null;
}

/**
 * A ready-made design that was made for another number of teams, made again for `teams`.
 *
 * @example
 * refit(designFromTemplate("promotion-league", 12), 10); // relegation is now places 9 and 10
 */
export function refit(design: Design, teams: number): Design | null {
  for (const t of DESIGN_TEMPLATES) {
    const next = remake(design, teams, t.stages, [t.minTeams, MAX_TEAMS]);
    if (next) return next;
  }
  return null;
}
