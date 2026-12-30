/** Names that must keep working: scripts, accents, joiners, emoji of several parts, markup. */
export const REAL_NAMES = [
  "São Paulo",
  "e\u0301quipe",
  "日本代表",
  "الأهلي",
  "नेपाल",
  // A Persian word with a zero-width non-joiner.
  "می\u200cخواهم",
  // A family, a flag of regional letters, the flag of England, a skin tone and a heart.
  "👨\u200d👩\u200d👧 Family",
  "🇮🇳 India",
  "🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f} England",
  "👍🏽 Up",
  "❤\ufe0f Hearts",
  "O'Neil & <b>Sons</b>",
];
