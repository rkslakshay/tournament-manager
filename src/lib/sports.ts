import type { TieRule } from "@/engine/tie";
import { DEFAULT_TIEBREAKERS, type BonusRules, type Tiebreaker } from "@/engine/types";

/**
 * Usual rules of a sport, offered when a tournament is created. They only fill in the form: the
 * engine knows nothing about sports, and organizers can change every value.
 */
export interface SportProfile {
  name: string;
  /** Other names it goes by, lower case. */
  aliases: readonly string[];
  points: { win: number; draw: number; loss: number; narrowWin?: number; narrowLoss?: number };
  allowDraws: boolean;
  tie: TieRule;
  tiebreakers: readonly Tiebreaker[];
  walkover: { winner: number; loser: number };
  bonus: BonusRules | null;
  /** Overs a side bats, for sports with net run rates. */
  overs: number | null;
  /** What a level match goes to. Null when the sport has no such thing. */
  extraTime: string | null;
  shootout: string | null;
  /** What one of several is called in a best-of match. */
  game: string;
}

const single: TieRule = { type: "SINGLE" };
const bestOf = (games: 3 | 5): TieRule => ({ type: "BEST_OF", games });
const DRAWS = { allowDraws: true, tie: single } as const;
const WINNER = { allowDraws: false, tie: single } as const;
const GAMES: readonly Tiebreaker[] = [
  "points",
  "headToHead",
  "goalDifference",
  "gamePointDifference",
  "seed",
  "alphabetical",
];

function profile(
  name: string,
  fields: Partial<SportProfile> & Pick<SportProfile, "points" | "allowDraws" | "tie">,
): SportProfile {
  return {
    name,
    aliases: [],
    tiebreakers: DEFAULT_TIEBREAKERS,
    walkover: { winner: 3, loser: 0 },
    bonus: null,
    overs: null,
    extraTime: "Extra time",
    shootout: "Penalties",
    game: "Game",
    ...fields,
  };
}

export const SPORTS: readonly SportProfile[] = [
  profile("Football", {
    aliases: ["soccer", "futsal"],
    ...DRAWS,
    points: { win: 3, draw: 1, loss: 0 },
  }),
  profile("Basketball", {
    ...WINNER,
    points: { win: 2, draw: 1, loss: 1 },
    walkover: { winner: 20, loser: 0 },
    extraTime: "Overtime",
    shootout: null,
  }),
  profile("Volleyball", {
    allowDraws: false,
    tie: bestOf(5),
    points: { win: 3, draw: 0, loss: 0, narrowWin: 2, narrowLoss: 1 },
    tiebreakers: [
      "wins",
      "points",
      "goalRatio",
      "gamePointRatio",
      "headToHead",
      "seed",
      "alphabetical",
    ],
    game: "Set",
  }),
  profile("Cricket", {
    ...DRAWS,
    points: { win: 2, draw: 1, loss: 0 },
    // Order of the ICC playing conditions; seeding stands in for the rankings.
    tiebreakers: ["points", "wins", "netRunRate", "headToHead", "seed", "alphabetical"],
    walkover: { winner: 1, loser: 0 },
    overs: 20,
    extraTime: null,
    shootout: "Super over",
  }),
  profile("Tennis", {
    allowDraws: false,
    tie: bestOf(3),
    points: { win: 1, draw: 0, loss: 0 },
    tiebreakers: GAMES,
    walkover: { winner: 1, loser: 0 },
    game: "Set",
  }),
  profile("Table tennis", {
    aliases: ["ping pong"],
    allowDraws: false,
    tie: bestOf(5),
    points: { win: 2, draw: 0, loss: 1 },
    tiebreakers: GAMES,
    walkover: { winner: 1, loser: 0 },
  }),
  profile("Badminton", {
    allowDraws: false,
    tie: bestOf(3),
    points: { win: 1, draw: 0, loss: 0 },
    tiebreakers: GAMES,
    walkover: { winner: 1, loser: 0 },
  }),
  profile("Squash", {
    allowDraws: false,
    tie: bestOf(5),
    points: { win: 1, draw: 0, loss: 0 },
    tiebreakers: GAMES,
    walkover: { winner: 1, loser: 0 },
  }),
  profile("Chess", {
    ...DRAWS,
    points: { win: 1, draw: 0.5, loss: 0 },
    walkover: { winner: 1, loser: 0 },
    extraTime: "Rapid or blitz play-off",
    shootout: "Armageddon",
  }),
  profile("Esports", {
    allowDraws: false,
    tie: bestOf(3),
    points: { win: 1, draw: 0, loss: 0 },
    tiebreakers: GAMES,
    walkover: { winner: 1, loser: 0 },
    game: "Map",
  }),
  profile("Ice hockey", {
    ...WINNER,
    points: { win: 3, draw: 1, loss: 0, narrowWin: 2, narrowLoss: 1 },
    extraTime: "Overtime",
    shootout: "Shootout",
  }),
  profile("Field hockey", {
    aliases: ["hockey"],
    ...DRAWS,
    points: { win: 3, draw: 1, loss: 0 },
    shootout: "Shootout",
  }),
  profile("Handball", { ...DRAWS, points: { win: 2, draw: 1, loss: 0 } }),
  profile("Kabaddi", { ...DRAWS, points: { win: 2, draw: 1, loss: 0 }, shootout: "Tiebreaker" }),
  profile("Rugby", {
    aliases: ["rugby union", "rugby sevens"],
    ...DRAWS,
    points: { win: 4, draw: 2, loss: 0 },
    // Four tries, entered by hand as nobody counts tries here, and a loss by seven or fewer.
    bonus: { manual: 1, lossWithin: { margin: 7, points: 1 } },
    shootout: "Kicks",
  }),
  profile("Baseball", {
    aliases: ["softball"],
    ...WINNER,
    points: { win: 1, draw: 0, loss: 0 },
    extraTime: "Extra innings",
    shootout: null,
  }),
];

/** For sports without a profile: football-style points, and every way of deciding a match. */
const OTHER = profile("Other", { ...DRAWS, points: { win: 3, draw: 1, loss: 0 } });

/**
 * The profile for a sport as typed by an organizer.
 *
 * @example
 * sportProfile(" soccer ").name; // "Football"
 */
export function sportProfile(sport: string): SportProfile {
  const key = sport.trim().toLowerCase();
  return SPORTS.find((s) => s.name.toLowerCase() === key || s.aliases.includes(key)) ?? OTHER;
}
