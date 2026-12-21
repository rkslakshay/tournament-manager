/**
 * How closely Podium plays each competition, decided one by one in the Phase 11 audit. This is
 * separate from how well its rules are sourced: a format can be fully verified and still only be
 * approximated.
 *
 * - SAME: the same stages, number of matches and way through. Only details such as lots, cards or
 *   a rare tie-break differ, and they are listed.
 * - CLOSE: the same stages and number of matches, but some pairings are decided differently, e.g.
 *   by rank instead of a draw, or Podium chooses which opponents meet once more.
 * - APPROXIMATE: matches or stages differ: some are left out, added, or replaced.
 */
export type Fidelity = "SAME" | "CLOSE" | "APPROXIMATE";

export const FIDELITY: Readonly<Record<string, Fidelity>> = {
  "premier-league": "SAME",
  "uefa-champions-league": "CLOSE",
  "fifa-world-cup": "CLOSE",
  "la-liga": "SAME",
  "serie-a": "SAME",
  bundesliga: "SAME",
  brasileirao: "SAME",
  "j1-league": "SAME",
  "indian-super-league": "SAME",
  "a-league-men": "CLOSE",
  mls: "APPROXIMATE",
  "scottish-premiership": "SAME",
  "scottish-league-cup": "CLOSE",
  "copa-do-brasil": "CLOSE",
  "caf-u23-africa-cup": "SAME",
  "african-nations-championship": "SAME",
  "indian-premier-league": "CLOSE",
  "icc-t20-world-cup": "CLOSE",
  "icc-cricket-world-cup": "SAME",
  "the-hundred": "CLOSE",
  "big-bash-league": "CLOSE",
  "pakistan-super-league": "CLOSE",
  "rugby-world-cup": "CLOSE",
  "six-nations": "SAME",
  "super-rugby-pacific": "APPROXIMATE",
  nba: "APPROXIMATE",
  euroleague: "SAME",
  "fiba-world-cup": "APPROXIMATE",
  "basketball-africa-league": "CLOSE",
  nfl: "APPROXIMATE",
  nhl: "APPROXIMATE",
  "mlb-postseason": "SAME",
  wimbledon: "CLOSE",
  "us-open": "CLOSE",
  "roland-garros": "CLOSE",
  "australian-open": "CLOSE",
  "atp-28": "CLOSE",
  "atp-32": "CLOSE",
  "atp-96": "CLOSE",
  "atp-finals": "SAME",
  "pro-kabaddi-league": "CLOSE",
  "afl-finals": "SAME",
  "volleyball-nations-league": "APPROXIMATE",
  "asian-beach-volleyball": "SAME",
  "ehf-champions-league": "APPROXIMATE",
  "ehf-european-league": "APPROXIMATE",
  "fih-hockey-world-cup": "APPROXIMATE",
  "world-curling-championships": "APPROXIMATE",
  "counter-strike-major": "CLOSE",
  "all-ireland-senior-football": "CLOSE",
  "water-polo-world-cup": "APPROXIMATE",
  "softball-world-cup-group": "SAME",
  "netball-world-cup": "APPROXIMATE",
};
