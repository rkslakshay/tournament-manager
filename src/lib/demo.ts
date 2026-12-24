/** Slugs of the demo tournaments created by `npm run db:seed`, linked from the landing page. */
export const DEMO_TOURNAMENTS = [
  {
    slug: "demo-league",
    format: "ROUND_ROBIN",
    label: "8-team league",
    description: "Round robin with live standings",
  },
  {
    slug: "demo-cup",
    format: "SINGLE_ELIM",
    label: "12-team cup",
    description: "Single elimination with byes",
  },
  {
    slug: "demo-world-cup",
    format: "GROUP_KNOCKOUT",
    label: "16-team groups + knockout",
    description: "Four groups, then a bracket",
  },
  {
    slug: "demo-swiss",
    format: "SWISS",
    label: "10-player Swiss",
    description: "Chess-style rounds ranked by points and Buchholz",
  },
  {
    slug: "demo-premier-t20",
    format: "CUSTOM",
    label: "League with a second chance",
    description: "Cricket: 8 teams, net run rate, two qualifiers, an eliminator and a final",
  },
  {
    slug: "demo-shuttle-open",
    format: "CUSTOM",
    label: "Swiss, then best-of-three knockout",
    description: "Badminton: 16 players, with the score of every game",
  },
] as const;
