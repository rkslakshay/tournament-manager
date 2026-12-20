/** Slugs of the demo tournaments created by `npm run db:seed`, linked from the landing page. */
export const DEMO_TOURNAMENTS = [
  { slug: "demo-league", label: "8-team league", description: "Round robin with live standings" },
  { slug: "demo-cup", label: "12-team cup", description: "Single elimination with byes" },
  {
    slug: "demo-world-cup",
    label: "16-team groups + knockout",
    description: "Four groups, then a bracket",
  },
  {
    slug: "demo-swiss",
    label: "10-player Swiss",
    description: "Chess-style rounds ranked by points and Buchholz",
  },
  {
    slug: "demo-premier-t20",
    label: "League with a second chance",
    description: "Cricket: 8 teams, net run rate, two qualifiers, an eliminator and a final",
  },
  {
    slug: "demo-shuttle-open",
    label: "Swiss, then best-of-three knockout",
    description: "Badminton: 16 players, with the score of every game",
  },
] as const;
