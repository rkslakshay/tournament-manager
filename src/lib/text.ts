/** Half of a character pair, or a control character other than a tab or line break. */
const BROKEN = /\p{Cs}|(?![\t\n\r])\p{Cc}/u;

/**
 * Whether a text can be stored and shown. PostgreSQL refuses a NUL and half an emoji, and no name
 * needs other control characters. Every script, accent and whole emoji is fine, joiners included.
 *
 * @example
 * isCleanText("日本 👩‍👧"); // true
 * isCleanText("Ants\u0000"); // false
 */
export function isCleanText(text: string): boolean {
  return !BROKEN.test(text);
}

export const BROKEN_TEXT =
  "The text has a hidden or broken character. Type it again instead of pasting it";
