import { createRng, shuffle } from "./random";
import { firstRoundPairs } from "./seeding";
import type { TeamId } from "./types";

/** A team as the draw sees it. Teams without a region are never kept apart. */
export interface DrawTeam {
  id: TeamId;
  region?: string | null;
}

/**
 * How teams are placed.
 * - SEEDED: by seed (snake order in groups, standard seeding in a bracket), nothing random.
 * - POTS: teams of similar strength share a pot and are drawn at random from it.
 * - RANDOM: everyone is drawn from one pot.
 * - REGIONAL: teams from the same region share a group (groups only).
 * - BLOCKS: the strongest teams together, then the next ones, as in divisions (groups only).
 */
export type DrawMethod = "SEEDED" | "POTS" | "RANDOM" | "REGIONAL" | "BLOCKS";

/** Attempts before a constrained draw is declared impossible. */
const ATTEMPTS = 400;

/**
 * Put teams, strongest first, into groups whose sizes differ by at most one.
 *
 * `maxPerRegion` limits teams from one region in a group and applies to the random methods. The
 * same seed always gives the same draw.
 *
 * @example
 * drawGroups(eightTeams, 2, { method: "POTS", seed: 7, maxPerRegion: 1 }); // [["a", ...], ["b", ...]]
 */
export function drawGroups(
  teams: readonly DrawTeam[],
  groupCount: number,
  options: { method: DrawMethod; seed: number; maxPerRegion?: number },
): TeamId[][] {
  if (options.method === "SEEDED") return snake(teams, groupCount);
  if (options.method === "REGIONAL") return byRegion(teams, groupCount);
  if (options.method === "BLOCKS") return inBlocks(teams, groupCount);

  const limit = options.maxPerRegion ?? Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const seed = options.seed + attempt * 7919;
    const order = options.method === "RANDOM" ? shuffle(teams, seed) : teams;
    const groups = drawFromPots(order, groupCount, limit, createRng(seed));
    if (groups) return groups;
  }
  throw new Error(
    "No draw keeps teams from one region apart as asked. Allow more of them in a group",
  );
}

/** Consecutive teams share a group; the first groups take the extra teams. */
function inBlocks(teams: readonly DrawTeam[], groupCount: number): TeamId[][] {
  const size = Math.floor(teams.length / groupCount);
  const larger = teams.length % groupCount;
  const start = (g: number) => g * size + Math.min(g, larger);
  return Array.from({ length: groupCount }, (_, g) =>
    teams.slice(start(g), start(g + 1)).map((t) => t.id),
  );
}

/** One random pass over the pots, or null when it runs into a dead end. */
function drawFromPots(
  teams: readonly DrawTeam[],
  groupCount: number,
  limit: number,
  random: () => number,
): TeamId[][] | null {
  const groups: DrawTeam[][] = Array.from({ length: groupCount }, () => []);
  for (let start = 0; start < teams.length; start += groupCount) {
    const pot = shuffle(teams.slice(start, start + groupCount), Math.floor(random() * 2 ** 31));
    const free = shuffle([...groups.keys()], Math.floor(random() * 2 ** 31));
    const allowed = (team: DrawTeam, g: number) =>
      !team.region ||
      (groups[g] as DrawTeam[]).filter((t) => t.region === team.region).length < limit;
    const placed = matchUp(pot.length, free.length, (t, g) =>
      allowed(pot[t] as DrawTeam, free[g] as number),
    );
    if (!placed) return null;
    placed.forEach((g, t) => (groups[free[g] as number] as DrawTeam[]).push(pot[t] as DrawTeam));
  }
  return groups.map((g) => g.map((t) => t.id));
}

/**
 * Give every item a different place it is allowed in, preferring low places, or null if that is
 * impossible (augmenting paths).
 *
 * @example
 * matchUp(2, 2, (item, place) => !(item === 0 && place === 0)); // [1, 0]
 */
export function matchUp(
  items: number,
  places: number,
  allowed: (item: number, place: number) => boolean,
): number[] | null {
  const holder = new Array<number>(places).fill(-1);
  const place = (item: number, tried: Set<number>): boolean => {
    for (let p = 0; p < places; p++) {
      if (tried.has(p) || !allowed(item, p)) continue;
      tried.add(p);
      if (holder[p] === -1 || place(holder[p] as number, tried)) {
        holder[p] = item;
        return true;
      }
    }
    return false;
  };
  for (let item = 0; item < items; item++) if (!place(item, new Set())) return null;
  return Array.from({ length: items }, (_, item) => holder.indexOf(item));
}

/**
 * Bracket order (seed 1 first) for a drawn knockout. With POTS the first two seeds keep their
 * places and 3-4, 5-8, 9-16 and so on are shuffled among themselves, as in badminton; RANDOM
 * shuffles everyone. Teams from one region are kept apart in round one wherever that is possible.
 *
 * @example
 * drawBracket(eightTeams, { method: "POTS", seed: 3 }); // ["s1", "s2", "s4", "s3", ...]
 */
export function drawBracket(
  teams: readonly DrawTeam[],
  options: { method: DrawMethod; seed: number; survivors?: number },
): TeamId[] {
  if (options.method !== "POTS" && options.method !== "RANDOM") return teams.map((t) => t.id);
  const pairs = firstRoundPairs(teams.length, options.survivors);
  const clashes = (order: DrawTeam[]) =>
    pairs.filter(([a, b]) => {
      const region = order[a - 1]?.region;
      return b !== null && !!region && region === order[b - 1]?.region;
    }).length;

  let best: DrawTeam[] = [];
  let fewest = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < ATTEMPTS && fewest > 0; attempt++) {
    const seed = options.seed + attempt * 7919;
    const order =
      options.method === "RANDOM" ? shuffle(teams, seed) : shuffleBands(teams, createRng(seed));
    const count = clashes(order);
    if (count < fewest) [best, fewest] = [order, count];
  }
  return best.map((t) => t.id);
}

function shuffleBands(teams: readonly DrawTeam[], random: () => number): DrawTeam[] {
  const order = teams.slice(0, 2);
  for (let size = 2; order.length < teams.length; size *= 2) {
    order.push(...shuffle(teams.slice(size, size * 2), Math.floor(random() * 2 ** 31)));
  }
  return order;
}

function snake(teams: readonly DrawTeam[], groupCount: number): TeamId[][] {
  const groups: TeamId[][] = Array.from({ length: groupCount }, () => []);
  teams.forEach((team, i) => {
    const column = i % groupCount;
    const forward = Math.floor(i / groupCount) % 2 === 0;
    (groups[forward ? column : groupCount - 1 - column] as TeamId[]).push(team.id);
  });
  return groups;
}

/** Largest regions first, filled group by group, so each region is split as little as possible. */
function byRegion(teams: readonly DrawTeam[], groupCount: number): TeamId[][] {
  const regions = new Map<string, DrawTeam[]>();
  for (const t of teams) regions.set(t.region ?? "", [...(regions.get(t.region ?? "") ?? []), t]);
  const ordered = [...regions.entries()]
    .sort(([a, x], [b, y]) => y.length - x.length || (a < b ? -1 : 1))
    .flatMap(([, members]) => members);
  const groups: TeamId[][] = [];
  for (let g = 0, at = 0; g < groupCount; g++) {
    const size = Math.floor(teams.length / groupCount) + (g < teams.length % groupCount ? 1 : 0);
    groups.push(ordered.slice(at, at + size).map((t) => t.id));
    at += size;
  }
  return groups;
}
