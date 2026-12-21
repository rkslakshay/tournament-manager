import type { Entry, StageSpec } from "@/engine/design";
import type { TieRule } from "@/engine/tie";
import type { Tiebreaker } from "@/engine/types";
import { newStage } from "../design-schema";
import { DESIGN_TEMPLATES } from "../design-templates";
import type { TournamentConfigInput } from "../tournament-config";

export const REGIONS = [
  "World",
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "Oceania",
  "South America",
] as const;
export const CATEGORIES = ["League", "Cup", "Championship", "International"] as const;
export const SHAPES = [
  "League",
  "League and play-offs",
  "Conferences",
  "Groups and knockout",
  "Swiss and knockout",
  "Knockout",
] as const;

/**
 * A real competition as Podium can run it. What its rules say is written as text here and must be
 * backed by `research/official.json`; `stages` and `rules` say the same thing to the engine.
 *
 * In the texts, `undefined` means the sources do not say, and `null` that it does not apply.
 */
export interface Profile {
  id: string;
  /** Name of its entry in research/official.json. */
  research: string;
  /** Shown name, when it differs from the research entry. */
  name?: string;
  sport: string;
  /** Empty for competitions between many countries. */
  countries: string[];
  region: (typeof REGIONS)[number];
  category: (typeof CATEGORIES)[number];
  shape: (typeof SHAPES)[number];
  /** The official number. */
  teams: number;
  /** Team counts `stages` can be made for. Only the official one when left out. */
  fits?: [min: number, max: number];
  summary: string;
  structure: string;
  advancement?: string | null;
  seeding?: string | null;
  points?: string | null;
  tieBreaks?: string | null;
  /** How one match is decided, and other special rules. */
  special?: string[];
  /** Rules of the real competition that Podium does differently or not at all. */
  differs: string[];
  /** Settings no source gave, which Podium filled in. */
  assumed?: string[];
  rules?: Partial<TournamentConfigInput>;
  stages: (teams: number) => StageSpec[];
}

export const seeds = (first: number, last: number | null = null): Entry => ({
  from: "SEEDS",
  first,
  last,
});
export const places = (stage: string, first: number, last = first): Entry => ({
  from: "PLACES",
  stage,
  first,
  last,
});
export const best = (stage: string, place: number, count: number, orLower = false): Entry => ({
  from: "BEST",
  stage,
  place,
  count,
  ...(orLower && { orLower }),
});

type Fields = Partial<StageSpec>;
export const league = (id: string, name: string, entries: Entry[], fields: Fields = {}) =>
  newStage(id, { name, kind: "LEAGUE", entries, ...fields });
export const knockout = (id: string, name: string, entries: Entry[], fields: Fields = {}) =>
  newStage(id, { name, kind: "KNOCKOUT", entries, ...fields });

export const bestOf = (games: 3 | 5 | 7): TieRule => ({ type: "BEST_OF", games });
export const twoLegs: TieRule = { type: "TWO_LEGS", awayGoals: false };
export const single: TieRule = { type: "SINGLE" };

/** The stages of one of Podium's own templates, for competitions with the same shape. */
export function template(id: string) {
  const found = DESIGN_TEMPLATES.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown template ${id}`);
  return found.stages;
}

/** Half of the team list, for a league in two conferences. */
export const half = (teams: number, second: boolean) =>
  second ? seeds(Math.ceil(teams / 2) + 1) : seeds(1, Math.ceil(teams / 2));

/**
 * After everyone has met, each team meets `count` opponents once more, as in the IPL. Only with an
 * even number of teams, so that all play as often; otherwise nothing.
 */
export const extra = (teams: number, count: number): Fields =>
  teams % 2 === 0 && count > 0 ? { extraMeetings: Math.min(count, teams - 1) } : {};

/** Which opponents a team meets once more: real competitions choose them, Podium does not. */
export const EXTRA_OPPONENTS = (who: string) =>
  `Which opponents a team meets once more is not taken from ${who}: Podium's schedule decides. With an odd number of teams there are no extra meetings.`;

/** A league whose first four play off, with a second chance for the first two. */
export const pagePlayoffs =
  (
    names: [first: string, second: string, third: string],
    table: (teams: number) => Fields = () => ({}),
  ) =>
  (teams: number) => [
    league("s1", "League", [seeds(1)], table(teams)),
    knockout("s2", names[0], [places("s1", 1, 2)]),
    knockout("s3", names[1], [places("s1", 3, 4)]),
    knockout("s4", names[2], [places("s2", 2), places("s3", 1)]),
    knockout("s5", "Final", [places("s2", 1), places("s4", 1)]),
  ];

export const DIFFERENCE_FIRST: Tiebreaker[] = [
  "points",
  "goalDifference",
  "goalsFor",
  "headToHead",
  "seed",
];
export const HEAD_TO_HEAD_FIRST: Tiebreaker[] = [
  "points",
  "headToHead",
  "goalDifference",
  "goalsFor",
  "seed",
];

/** Differences that many competitions share. */
export const LOTS = "Lots are replaced by the order of your team list.";
export const CARDS = "Cards and fair play are not counted.";
export const RANKING = "Your team list stands in for the official ranking.";
export const BY_RANK =
  "Opponents in the knockout are set by rank, not by the places the organizer fixed beforehand.";
