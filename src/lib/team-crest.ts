/** Dark enough for white letters, and apart enough to tell neighbours in a table from each other. */
const COLOURS = [
  "#1f4e8c",
  "#8c2f39",
  "#1f6f54",
  "#5b3a8e",
  "#94560f",
  "#0f6674",
  "#7a2e6b",
  "#48611f",
  "#44597d",
  "#a03c1c",
] as const;

/** Teams are often called after their colours. */
const NAMED: ReadonlyArray<[RegExp, string]> = [
  [/\b(red|crimson|scarlet)\b/i, "#a62a33"],
  [/\bblue\b/i, "#1f4e8c"],
  [/\bgreen\b/i, "#1f6f54"],
  [/\b(gold|golden|yellow)\b/i, "#94690f"],
  [/\borange\b/i, "#b04a12"],
  [/\b(purple|violet)\b/i, "#5b3a8e"],
  [/\b(black|night)\b/i, "#2f3644"],
  [/\b(white|silver|gr[ae]y)\b/i, "#5d6b80"],
];

/**
 * Letters and colour that go with a team's name, always the same ones for the same name.
 *
 * @example
 * crestOf("Red Lions"); // { letters: "RL", colour: "#…" }
 */
export function crestOf(name: string): { letters: string; colour: string } {
  const words = name.trim().split(/\s+/);
  const first = (word = "") => [...word][0] ?? "";
  const letters =
    words.length > 1
      ? first(words[0]) + first(words.at(-1))
      : [...name.trim()].slice(0, 2).join("");
  let hash = 0x811c9dc5;
  for (const char of name) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193);
  // The low bits alone repeat too often for short names.
  const colour = COLOURS[((hash ^ (hash >>> 15)) >>> 0) % COLOURS.length]!;
  return {
    letters: letters.toUpperCase(),
    colour: NAMED.find(([word]) => word.test(name))?.[1] ?? colour,
  };
}
