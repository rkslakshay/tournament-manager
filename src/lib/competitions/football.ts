import type { StageSpec } from "@/engine/design";
import {
  best,
  bestOf,
  BY_RANK,
  CARDS,
  DIFFERENCE_FIRST,
  half,
  HEAD_TO_HEAD_FIRST,
  knockout,
  league,
  LOTS,
  places,
  type Profile,
  RANKING,
  seeds,
  single,
  template,
  twoLegs,
} from "./profile";

/** Home and away in one table. The last `down` teams are relegated; fewer in a small league. */
function nationalLeague({
  down,
  up,
  ...fields
}: Omit<Profile, "sport" | "category" | "shape" | "stages" | "fits"> & {
  down: number;
  up?: { name: string; last: number };
}): Profile {
  return {
    ...fields,
    sport: "Football",
    category: "League",
    shape: "League",
    fits: [4, 36],
    stages: (teams) => {
      const stay = teams - Math.min(down, Math.floor(teams / 4));
      const zones: StageSpec["zones"] = [
        ...(up && up.last <= stay / 2
          ? [{ name: up.name, first: 1, last: up.last, tone: "UP" } as const]
          : []),
        { name: "Relegation", first: stay + 1, last: teams, tone: "DOWN" },
      ];
      return [league("s1", "League", [seeds(1)], { legs: 2, zones })];
    },
  };
}

export const FOOTBALL: Profile[] = [
  nationalLeague({
    id: "premier-league",
    research: "Premier League",
    countries: ["England"],
    region: "Europe",
    teams: 20,
    down: 3,
    summary: "Twenty clubs, home and away. The best record wins and three go down.",
    structure: "One league. Everyone meets everyone home and away: 38 matches each.",
    advancement: "First is champion. The last three are relegated.",
    seeding: null,
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Goal difference, goals, matches between the clubs, away goals in those matches. As a last resort a play-off (2024/25 handbook).",
    differs: [
      "Away goals between level clubs, and a play-off at neutral ground, are not included.",
      "Places for European cups are not marked, as their number was not stated.",
    ],
    rules: { tiebreakers: DIFFERENCE_FIRST },
  }),
  {
    id: "uefa-champions-league",
    research: "UEFA Champions League",
    sport: "Football",
    countries: [],
    region: "Europe",
    category: "Cup",
    shape: "Swiss and knockout",
    teams: 36,
    fits: [12, 48],
    summary: "One table of 36 clubs with eight matches each, a play-off round, then a knockout.",
    structure: "League phase: every club plays eight different opponents, four at home.",
    advancement:
      "Places 1 to 8 reach the round of 16. Places 9 to 24 play for the other eight places. The rest are out.",
    seeding:
      "Four pots of nine by club coefficient. Two opponents from each pot, none from the same country.",
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Goal difference, goals, away goals, wins, away wins, opponents' points, goal difference and goals, cards, club coefficient.",
    differs: [
      "UEFA draws all eight opponents beforehand. Podium pairs each round by the results so far (Swiss), without pots or country rules.",
      "A Swiss table is ordered by points, the opponents' points, goal difference, then goals.",
      BY_RANK,
    ],
    assumed: ["Two legs per tie and a single final: the articles that were read do not cover it."],
    stages: template("league-phase"),
  },
  {
    id: "fifa-world-cup",
    research: "FIFA World Cup",
    sport: "Football",
    countries: [],
    region: "World",
    category: "International",
    shape: "Groups and knockout",
    teams: 48,
    fits: [12, 64],
    summary: "Twelve groups of four, then a knockout of 32 with the best third-placed teams.",
    structure: "Twelve groups of four, one match against each.",
    advancement:
      "The first two of each group and the eight best third-placed teams reach a round of 32. The losing semi-finalists play for third place.",
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Points, goal difference and goals between the level teams; then all goal difference, all goals, conduct score, world ranking.",
    special: ["Level knockout matches: extra time, then penalties."],
    differs: [BY_RANK, CARDS, RANKING],
    assumed: ["Groups drawn from pots."],
    rules: { tiebreakers: HEAD_TO_HEAD_FIRST },
    stages: template("groups-best-thirds"),
  },
  nationalLeague({
    id: "la-liga",
    research: "La Liga",
    countries: ["Spain"],
    region: "Europe",
    teams: 20,
    down: 3,
    summary: "Twenty clubs, home and away. Level clubs are split by their own matches first.",
    structure: "One league. Everyone meets everyone home and away.",
    advancement: "First is champion. The last three are relegated.",
    seeding: null,
    tieBreaks:
      "Points between the clubs, goal difference between them, all goal difference, all goals, fair play, a decider.",
    differs: [CARDS, "A decider at neutral ground is not included."],
    rules: { tiebreakers: HEAD_TO_HEAD_FIRST },
  }),
  nationalLeague({
    id: "serie-a",
    research: "Serie A",
    countries: ["Italy"],
    region: "Europe",
    teams: 20,
    down: 3,
    summary: "Twenty clubs, home and away, with a deciding match when the title is level.",
    structure: "One league. Everyone meets everyone home and away.",
    advancement: "First is champion. The last three are relegated.",
    seeding: null,
    tieBreaks:
      "Points between the clubs, goal difference between them, all goal difference, all goals, lots. A level title goes to one deciding match, a level 17th place to two.",
    differs: [
      "Deciding matches for the title and for 17th place have to be played outside Podium. Its table uses the other tie-breaks.",
      LOTS,
    ],
    rules: { tiebreakers: HEAD_TO_HEAD_FIRST },
  }),
  nationalLeague({
    id: "bundesliga",
    research: "Bundesliga",
    countries: ["Germany"],
    region: "Europe",
    teams: 18,
    down: 2,
    up: { name: "Champions League", last: 4 },
    summary: "Eighteen clubs, home and away. Two go down and 16th has to defend its place.",
    structure: "One league. Everyone meets everyone home and away.",
    advancement:
      "The first four reach the Champions League. The last two are relegated, and 16th plays the third of the second division.",
    seeding: null,
    tieBreaks:
      "Goal difference, goals, matches between the clubs, away goals in them, all away goals, a decider.",
    differs: [
      "The relegation play-off against a club of another division is not included.",
      "Away goals between level clubs, and a decider, are not included.",
    ],
    rules: {
      tiebreakers: ["points", "goalDifference", "goalsFor", "headToHead", "awayGoals", "seed"],
    },
  }),
  nationalLeague({
    id: "brasileirao",
    research: "Campeonato Brasileiro Série A",
    countries: ["Brazil"],
    region: "South America",
    teams: 20,
    down: 4,
    up: { name: "Libertadores", last: 5 },
    summary: "Twenty clubs, home and away. Wins count before goal difference, and four go down.",
    structure: "One league. 19 matches at home and 19 away.",
    advancement:
      "Most points wins. The first five reach the Copa Libertadores, the next six the Copa Sudamericana. The last four are relegated.",
    seeding: null,
    tieBreaks:
      "Wins, goal difference, goals, matches between the clubs (only when two are level), fewest red cards, fewest yellow cards, lots.",
    differs: [
      CARDS,
      LOTS,
      "Matches between the clubs also count when more than two are level.",
      "Places for the Copa Sudamericana are not marked.",
    ],
    rules: {
      tiebreakers: ["points", "wins", "goalDifference", "goalsFor", "headToHead", "seed"],
    },
  }),
  nationalLeague({
    id: "j1-league",
    research: "J1 League",
    countries: ["Japan"],
    region: "Asia",
    teams: 20,
    down: 3,
    summary: "Twenty clubs, home and away over 38 rounds. Three go down.",
    structure: "One league. 38 rounds, home and away.",
    advancement: "First is champion. The last three are relegated.",
    seeding: null,
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Goal difference, goals, then points, goal difference and goals between the clubs. Lots only if needed.",
    differs: [LOTS, "Exceptions for club licences are up to the organizer."],
    rules: { tiebreakers: DIFFERENCE_FIRST },
  }),
  {
    id: "indian-super-league",
    research: "Indian Super League",
    sport: "Football",
    countries: ["India"],
    region: "Asia",
    category: "League",
    shape: "League and play-offs",
    teams: 13,
    fits: [7, 32],
    summary: "A home and away league for the Shield, then the first six play for the Cup.",
    structure: "One league, home and away, then play-offs.",
    advancement:
      "The first two wait in the semi-finals. 3rd plays 6th and 4th plays 5th to join them. Two-legged semi-finals, one final.",
    tieBreaks:
      "Goal difference, goals, then points, goal difference and goals between the clubs, fair play, lots.",
    differs: [CARDS, LOTS],
    rules: { tiebreakers: DIFFERENCE_FIRST },
    stages: () => [
      league("s1", "League", [seeds(1)], { legs: 2 }),
      knockout("s2", "Knockout round", [places("s1", 3, 6)], { survivors: 2 }),
      knockout("s3", "Semi-finals and final", [places("s1", 1, 2), places("s2", 1, 2)], {
        tie: twoLegs,
        finalTie: single,
      }),
    ],
  },
  {
    id: "a-league-men",
    research: "A-League Men",
    sport: "Football",
    countries: ["Australia", "New Zealand"],
    region: "Oceania",
    category: "League",
    shape: "League and play-offs",
    teams: 12,
    fits: [7, 32],
    summary: "A season, then finals for six clubs where the first two wait in the semi-finals.",
    structure: "A season in one table, then a finals series for the first six.",
    advancement:
      "3rd hosts 6th and 4th hosts 5th. 1st meets the lowest-placed winner and 2nd the other, over two legs. One Grand Final.",
    seeding: "By league place, set again for the semi-finals.",
    tieBreaks: "Goal difference, goals, wins, matches between the clubs, fair play, and more.",
    differs: [
      "Here everyone meets twice: 22 matches each. The real season has four more against chosen clubs.",
      CARDS,
    ],
    rules: {
      tiebreakers: ["points", "goalDifference", "goalsFor", "wins", "headToHead", "seed"],
    },
    stages: () => [
      league("s1", "League", [seeds(1)], { legs: 2 }),
      knockout("s2", "Elimination finals", [places("s1", 3, 6)], { survivors: 2 }),
      knockout("s3", "Semi-finals and Grand Final", [places("s1", 1, 2), places("s2", 1, 2)], {
        tie: twoLegs,
        finalTie: single,
      }),
    ],
  },
  {
    id: "mls",
    research: "Major League Soccer",
    sport: "Football",
    countries: ["United States", "Canada"],
    region: "North America",
    category: "League",
    shape: "Conferences",
    teams: 30,
    fits: [18, 48],
    summary: "Two conferences, a wild card, a best-of-three round and single knockout matches.",
    structure:
      "Two conferences of 15. 34 matches: twice against each club of the conference and once against six of the other.",
    advancement:
      "The first seven of each conference go through and 8th hosts 9th for the last place. Round One, conference semi-finals and final, then one final between the conferences.",
    seeding: "By conference place: 1 v 8 or 9, 2 v 7, 3 v 6, 4 v 5.",
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Wins, goal difference, goals, cards, away goal difference, away goals, home goal difference, home goals, lots.",
    special: [
      "Round One is best of three; every other round is a single match.",
      "Wild Card and Round One go straight to penalties; later rounds have extra time first.",
    ],
    differs: [
      "The six matches against clubs of the other conference are left out.",
      "Cards, away goal difference and home figures are not tie-breaks in Podium.",
      "After Round One opponents are set by rank, not by a fixed bracket.",
    ],
    rules: {
      tiebreakers: ["points", "wins", "goalDifference", "goalsFor", "awayGoals", "seed"],
    },
    stages: (teams) => [
      ...["Eastern", "Western"].flatMap((name, i) => {
        const id = (n: number) => `s${n * 2 + i + 1}`;
        return [
          league(id(0), `${name} Conference`, [half(teams, i === 1)], { legs: 2 }),
          knockout(id(1), `${name} Wild Card`, [places(id(0), 8, 9)]),
          knockout(id(2), `${name} Round One`, [places(id(0), 1, 7), places(id(1), 1)], {
            tie: bestOf(3),
            survivors: 4,
          }),
          knockout(id(3), `${name} semi-finals and final`, [places(id(2), 1, 4)]),
        ];
      }),
      knockout("s9", "MLS Cup", [places("s7", 1), places("s8", 1)]),
    ],
  },
  {
    id: "scottish-premiership",
    research: "Scottish Premiership",
    sport: "Football",
    countries: ["Scotland"],
    region: "Europe",
    category: "League",
    shape: "League",
    teams: 12,
    fits: [6, 24],
    summary: "Three rounds, then the table splits in half and each half plays on.",
    structure:
      "Everyone meets three times. After 33 matches the first six and the last six play once more among themselves, keeping all points.",
    advancement: "The top half plays for the title. No club can leave its half.",
    seeding: null,
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Goal difference, goals, points between the clubs, goal difference between them. One deciding match if a title or a place depends on it.",
    differs: ["A deciding match at neutral ground has to be played outside Podium."],
    rules: { tiebreakers: DIFFERENCE_FIRST },
    stages: (teams) => {
      const top = Math.ceil(teams / 2);
      return [
        league("s1", "First phase", [seeds(1)], { legs: 3 }),
        league("s2", "Bottom half", [places("s1", top + 1, teams)], { carryOver: "ALL" }),
        league("s3", "Top half", [places("s1", 1, top)], { carryOver: "ALL" }),
      ];
    },
  },
  {
    id: "scottish-league-cup",
    research: "Scottish League Cup",
    sport: "Football",
    countries: ["Scotland"],
    region: "Europe",
    category: "Cup",
    shape: "Groups and knockout",
    teams: 45,
    summary: "Forty clubs in groups; five more join for the knockout. Shoot-outs earn a point.",
    structure: "Eight groups of five, one match against each. Then a knockout of 16.",
    advancement:
      "Eight group winners and the three best runners-up join the five clubs that play in Europe.",
    seeding: "Groups are seeded. The five clubs from Europe and the three best winners are seeded.",
    points: "Win 3. A draw is 1 each, and a shoot-out gives its winner one more.",
    tieBreaks: "Goal difference, goals, away goals, wins, away wins, points between them, lots.",
    differs: [
      "The knockout is not drawn: opponents are set by rank.",
      "A win on penalties counts as a win in the tie-breaks.",
      LOTS,
      "The first five teams of your list are the ones that join later.",
    ],
    rules: {
      allowDraws: false,
      pointsForWin: 3,
      pointsForLoss: 0,
      pointsForNarrowWin: 2,
      pointsForNarrowLoss: 1,
      tiebreakers: [
        "points",
        "goalDifference",
        "goalsFor",
        "awayGoals",
        "wins",
        "awayWins",
        "headToHead",
        "seed",
      ],
    },
    stages: () => [
      league("s1", "Group stage", [seeds(6)], { groups: 8, draw: "POTS" }),
      knockout("s2", "Knockout", [seeds(1, 5), places("s1", 1), best("s1", 2, 3)]),
    ],
  },
  {
    id: "copa-do-brasil",
    research: "Copa do Brasil",
    sport: "Football",
    countries: ["Brazil"],
    region: "South America",
    category: "Cup",
    shape: "Knockout",
    teams: 126,
    summary: "126 clubs, nine phases. The stronger a club, the later it joins.",
    structure: "Knockout in nine phases.",
    advancement:
      "28 clubs start, 74 join in phase 2, 4 in phase 3 and 20 in phase 5. The winner of each tie goes on.",
    seeding: "By ranking. Phase 1 pairs the better half with the other; later phases are drawn.",
    points: null,
    tieBreaks: null,
    special: [
      "Phases 1 to 4 and the final are one match, with penalties when level. Phases 5 to 8 have two legs.",
    ],
    differs: ["Podium does not draw every phase again: opponents are set by rank."],
    stages: () => [
      knockout("s1", "Phase 1", [seeds(99)], { survivors: 14, draw: "POTS" }),
      knockout("s2", "Phase 2", [seeds(25, 98), places("s1", 1, 14)], { survivors: 44 }),
      knockout("s3", "Phases 3 and 4", [seeds(21, 24), places("s2", 1, 44)], { survivors: 12 }),
      knockout("s4", "Phases 5 to 9", [seeds(1, 20), places("s3", 1, 12)], {
        tie: twoLegs,
        finalTie: single,
      }),
    ],
  },
  {
    id: "caf-u23-africa-cup",
    research: "CAF U-23 Africa Cup of Nations",
    sport: "Football",
    countries: [],
    region: "Africa",
    category: "International",
    shape: "Groups and knockout",
    teams: 8,
    summary: "Two groups of four, crossed semi-finals, a match for third place and a final.",
    structure: "Two groups of four, one match against each.",
    advancement: "The first two of each group meet crosswise in the semi-finals.",
    seeding: "The host and the holder head a group; the rest are drawn.",
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Two level teams: goal difference, goals, lots. More than two: the matches between them first.",
    special: ["The match for third place has no extra time."],
    differs: [
      "Podium uses one order for two or more level teams: goal difference, goals, then their own matches.",
      LOTS,
    ],
    rules: { tiebreakers: DIFFERENCE_FIRST },
    stages: () => [
      league("s1", "Group stage", [seeds(1)], { groups: 2, draw: "POTS" }),
      knockout("s2", "Knockout", [places("s1", 1, 2)], { thirdPlaceMatch: true }),
    ],
  },
  {
    id: "african-nations-championship",
    research: "African Nations Championship (CHAN)",
    sport: "Football",
    countries: [],
    region: "Africa",
    category: "International",
    shape: "Groups and knockout",
    teams: 19,
    fits: [12, 24],
    summary: "Four groups of unequal size, then quarter-finals.",
    structure: "19 teams in groups of five, five, five and four, one match against each.",
    advancement: "The first two of each group reach the quarter-finals.",
    points: "Win 3, draw 1, loss 0.",
    tieBreaks: "The matches between the level teams first. Fair play before lots.",
    differs: [CARDS, LOTS],
    assumed: [
      "Groups drawn from pots.",
      "All goal difference and goals after the teams' own matches.",
    ],
    rules: { tiebreakers: HEAD_TO_HEAD_FIRST },
    stages: () => [
      league("s1", "Group stage", [seeds(1)], { groups: 4, draw: "POTS" }),
      knockout("s2", "Knockout", [places("s1", 1, 2)]),
    ],
  },
];
