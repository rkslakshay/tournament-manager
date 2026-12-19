/**
 * Bracket size for a team count: the next power of two at or above it.
 *
 * @example
 * bracketSize(12); // 16
 */
export function bracketSize(teamCount: number): number {
  if (teamCount < 2) throw new Error("A bracket needs at least 2 teams");
  let size = 1;
  while (size < teamCount) size *= 2;
  return size;
}

/**
 * Standard seed order for a bracket of `size` slots, read top to bottom. Adjacent slots meet in
 * round one, and the top seeds are kept apart until the latest possible round.
 *
 * Built by repeatedly replacing each seed s with the pair (s, 2m + 1 - s) as the bracket
 * doubles to size 2m.
 *
 * @example
 * seedBracket(8); // [1, 8, 4, 5, 2, 7, 3, 6]
 */
export function seedBracket(size: number): number[] {
  if (size < 1 || (size & (size - 1)) !== 0) throw new Error("Bracket size must be a power of two");
  return seedSections(size, 1);
}

/** `seedBracket` for a bracket that stops with `survivors` teams left, one per section. */
function seedSections(size: number, survivors: number): number[] {
  let order = Array.from({ length: survivors }, (_, i) => i + 1);
  while (order.length < size) {
    const next = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, next - seed]);
  }
  return order;
}

/**
 * Round-one pairings by seed for `teamCount` teams. Seeds beyond the team count are byes (null),
 * so byes always go to the highest seeds. The home slot is never a bye. With `survivors` the
 * bracket is that many sections, each producing one team, with the top seeds kept apart.
 *
 * @example
 * firstRoundPairs(3); // [[1, null], [2, 3]]
 */
export function firstRoundPairs(teamCount: number, survivors = 1): Array<[number, number | null]> {
  if (teamCount <= survivors) throw new Error("A bracket needs more teams than it lets through");
  const order = seedSections(survivors * bracketSize(Math.ceil(teamCount / survivors)), survivors);
  const pairs: Array<[number, number | null]> = [];
  for (let i = 0; i < order.length; i += 2) {
    const a = order[i] as number;
    const b = order[i + 1] as number;
    const [home, away] = a < b ? [a, b] : [b, a];
    pairs.push([home, away > teamCount ? null : away]);
  }
  return pairs;
}

/**
 * Teams strongest first: by seed, then by id so equal seeds still give one fixed order whatever
 * the input order. Throws on duplicate team ids.
 *
 * @example
 * orderBySeed([{ id: "b", seed: 2 }, { id: "a", seed: 1 }]).map((t) => t.id); // ["a", "b"]
 */
export function orderBySeed<T extends { id: string; seed: number }>(teams: readonly T[]): T[] {
  if (new Set(teams.map((t) => t.id)).size !== teams.length) throw new Error("Duplicate team ids");
  return [...teams].sort((a, b) => a.seed - b.seed || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
