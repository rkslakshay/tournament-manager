/**
 * Team names from pasted text: one per line (commas and tabs also split), trimmed, blanks
 * dropped.
 *
 * @example
 * parseTeamList("Ants\n  Bees \n\nCats"); // ["Ants", "Bees", "Cats"]
 */
export function parseTeamList(text: string): string[] {
  return text
    .split(/[\n,\t]/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
}

/** A team as typed, with the optional details a draw can use. */
export interface TypedTeam {
  name: string;
  region?: string;
  rating?: number;
}

/**
 * Teams from pasted text. After a name, `|` adds a region and a rating, in either order.
 *
 * @example
 * parseTeams("Ants | North | 1500\nBees");
 * // [{ name: "Ants", region: "North", rating: 1500 }, { name: "Bees" }]
 */
export function parseTeams(text: string): TypedTeam[] {
  return text.split("\n").flatMap((line) => {
    if (!line.includes("|")) return parseTeamList(line).map((name) => ({ name }));
    const [name = "", ...details] = line.split("|").map((part) => part.trim());
    const rating = details.find((d) => /^\d+$/.test(d));
    const region = details.find((d) => d !== "" && d !== rating);
    if (name === "") return [];
    return [{ name, ...(region && { region }), ...(rating && { rating: Number(rating) }) }];
  });
}

/**
 * Copy of `items` with the element at `from` moved to index `to` (clamped to the list).
 *
 * @example
 * moveItem(["a", "b", "c"], 2, 0); // ["c", "a", "b"]
 */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = [...items];
  if (from < 0 || from >= out.length) return out;
  const target = Math.max(0, Math.min(out.length - 1, to));
  const [item] = out.splice(from, 1);
  out.splice(target, 0, item as T);
  return out;
}
