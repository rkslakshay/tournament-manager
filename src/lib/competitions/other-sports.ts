import { newStage } from "../design-schema";
import {
  best,
  bestOf,
  DIFFERENCE_FIRST,
  half,
  HEAD_TO_HEAD_FIRST,
  knockout,
  league,
  extra,
  EXTRA_OPPONENTS,
  LOTS,
  pagePlayoffs,
  places,
  type Profile,
  RANKING,
  seeds,
  twoLegs,
} from "./profile";

const FIXED_LINES =
  "Seeds stand in fixed lines instead of being drawn in groups, and the others by your team list.";

const grandSlam = (
  id: string,
  name: string,
  country: string,
  region: Profile["region"],
): Profile => ({
  id,
  research: "Grand Slam tennis (singles)",
  name: `${name} (men's singles)`,
  sport: "Tennis",
  countries: [country],
  region,
  category: "Championship",
  shape: "Knockout",
  teams: 128,
  fits: [4, 128],
  summary: "128 players, seven rounds. Lose once and you are out.",
  structure: "Knockout of 128 players: direct entries, qualifiers and eight wild cards.",
  advancement: "The winner of each match goes on, up to the final.",
  seeding: "16 to 32 seeds. 1 and 2 are at opposite ends; the others are drawn in groups.",
  points: null,
  tieBreaks: null,
  special: [
    "Best of five sets. Every event other than men's singles is best of three.",
    "A 10-point tie-break in the final set.",
  ],
  differs: [FIXED_LINES, "The qualifying tournament is not included."],
  stages: () => [knockout("s1", "Main draw", [seeds(1)], { tie: bestOf(5) })],
});

/**
 * First-round groups in two halves that stay apart, for a second round that counts earlier matches
 * again. Both halves are equally strong: seeds 1, 4, 5, 8 … against 2, 3, 6, 7 …
 */
const twoPaths = (teams: number, groups: number) => {
  const pair = (first: number) => seeds(first, first + 1);
  const second = Array.from({ length: teams / 4 }, (_, i) => pair(4 * i + 2));
  const first = second.slice(1).map((_, i) => pair(4 * i + 4));
  return [[seeds(1, 1), ...first, seeds(teams, teams)], second].map((entries, i) =>
    league(`s${i + 1}`, `First round ${i === 0 ? "I" : "II"}`, entries, { groups, draw: "POTS" }),
  );
};

const atpDraw = (teams: 28 | 32 | 96, seeded: number, byes: string): Profile => ({
  id: `atp-${teams}`,
  research: "ATP Tour singles draws",
  name: `ATP Tour event, draw of ${teams}`,
  sport: "Tennis",
  countries: [],
  region: "World",
  category: "Championship",
  shape: "Knockout",
  teams,
  fits: [4, 128],
  summary: `A knockout for ${teams} players. ${byes}`,
  structure: `Knockout on a draw sheet of ${teams > 32 ? 128 : 32} lines. ${byes}`,
  advancement: "The winner of each match goes on, up to the final.",
  seeding: `${seeded} seeds. 1 and 2 are at opposite ends; the others are drawn in groups.`,
  points: null,
  tieBreaks: null,
  differs: [FIXED_LINES],
  assumed: ["Best of three sets: this chapter of the rule book does not say it."],
  stages: () => [knockout("s1", "Main draw", [seeds(1)], { tie: bestOf(3) })],
});

export const OTHER_SPORTS: Profile[] = [
  {
    id: "nba",
    research: "NBA",
    sport: "Basketball",
    countries: ["United States", "Canada"],
    region: "North America",
    category: "League",
    shape: "Conferences",
    teams: 30,
    fits: [20, 48],
    summary: "Two conferences, a play-in for the last places, then best-of-seven series.",
    structure: "Two conferences of 15. 82 games each.",
    advancement:
      "Places 1 to 6 of each conference are through. 7 plays 8 for seed 7, and the loser plays the winner of 9 against 10 for seed 8. Then series up to the Finals.",
    seeding: "By conference place: 1 v 8, 4 v 5, 2 v 7, 3 v 6, in a fixed bracket.",
    points: "Ranked by winning percentage.",
    tieBreaks:
      "Games between the teams, division winner, division record, conference record, records against play-off teams, point difference, lots.",
    special: ["Play-in games are single games. Every series is best of seven."],
    differs: [
      "82 games against uneven opponents are not possible. Here everyone meets twice within the conference: 28 games each.",
      "Divisions and records against parts of the league are not tie-breaks in Podium.",
    ],
    rules: {
      allowDraws: false,
      pointsForWin: 1,
      pointsForLoss: 0,
      tiebreakers: ["points", "headToHead", "goalDifference", "seed"],
    },
    stages: (teams) => [
      ...["Eastern", "Western"].flatMap((name, i) => {
        const id = (n: number) => `s${n * 2 + i + 1}`;
        const conference = id(0);
        return [
          league(conference, `${name} Conference`, [half(teams, i === 1)], { legs: 2 }),
          knockout(id(1), `${name} play-in, 7 v 8`, [places(conference, 7, 8)]),
          knockout(id(2), `${name} play-in, 9 v 10`, [places(conference, 9, 10)]),
          knockout(id(3), `${name} play-in, seed 8`, [places(id(1), 2), places(id(2), 1)]),
          knockout(
            id(4),
            `${name} play-offs`,
            [places(conference, 1, 6), places(id(1), 1), places(id(3), 1)],
            { tie: bestOf(7) },
          ),
        ];
      }),
      knockout("s11", "NBA Finals", [places("s9", 1), places("s10", 1)], { tie: bestOf(7) }),
    ],
  },
  {
    id: "euroleague",
    research: "EuroLeague",
    sport: "Basketball",
    countries: [],
    region: "Europe",
    category: "League",
    shape: "League and play-offs",
    teams: 20,
    fits: [11, 32],
    summary: "A long league, a play-in, best-of-five series and a Final Four.",
    structure: "Twenty clubs in one table, home and away: 38 rounds.",
    advancement:
      "Places 1 to 6 are through. 7 to 10 contest the last two places in the play-in. Four series, then the Final Four.",
    points: "Ranked by wins.",
    tieBreaks:
      "Wins between the clubs, point difference between them, all point difference, points scored, sum of quotients.",
    special: ["Play-offs are best of five. Final Four games are single games."],
    differs: ["The last tie-break, a sum of quotients, is not counted."],
    assumed: [
      "Play-in pairs as in the NBA: 7 v 8, 9 v 10, then the loser of the first against the winner of the second.",
    ],
    rules: {
      allowDraws: false,
      pointsForWin: 1,
      pointsForLoss: 0,
      tiebreakers: HEAD_TO_HEAD_FIRST,
    },
    stages: () => [
      league("s1", "Regular season", [seeds(1)], { legs: 2 }),
      knockout("s2", "Play-in, 7 v 8", [places("s1", 7, 8)]),
      knockout("s3", "Play-in, 9 v 10", [places("s1", 9, 10)]),
      knockout("s4", "Play-in, last place", [places("s2", 2), places("s3", 1)]),
      knockout("s5", "Play-offs", [places("s1", 1, 6), places("s2", 1), places("s4", 1)], {
        tie: bestOf(5),
        survivors: 4,
      }),
      knockout("s6", "Final Four", [places("s5", 1, 4)]),
    ],
  },
  {
    id: "fiba-world-cup",
    research: "FIBA Basketball World Cup",
    sport: "Basketball",
    countries: [],
    region: "World",
    category: "International",
    shape: "Groups and knockout",
    teams: 32,
    summary: "Eight groups, four stronger groups, then quarter-finals.",
    structure: "Eight groups of four, one game against each. Then a second round.",
    advancement:
      "The first two of each group reach four new groups of four, and the first two there the quarter-finals.",
    differs: [
      "Games for places 17 to 32 are not included.",
      "Second-round groups are made by rank, not by the published plan.",
    ],
    assumed: ["Groups drawn from pots.", "A second round that starts from zero."],
    stages: () => [
      league("s1", "First round", [seeds(1)], { groups: 8, draw: "POTS" }),
      league("s2", "Second round", [places("s1", 1, 2)], { groups: 4 }),
      knockout("s3", "Final phase", [places("s2", 1, 2)]),
    ],
  },
  {
    id: "basketball-africa-league",
    research: "Basketball Africa League",
    sport: "Basketball",
    countries: [],
    region: "Africa",
    category: "League",
    shape: "Conferences",
    teams: 12,
    fits: [10, 32],
    summary: "Two conferences, then one play-off of eight with two-game quarter-finals.",
    structure: "Twelve teams in two conferences.",
    advancement:
      "The best four of each conference reach the play-offs. Quarter-finals are two games with the scores added.",
    seeding: "The eight are ranked again as one list: 1 v 8 and so on.",
    differs: [
      "The eight are placed by conference place first, then by record, instead of one new ranking.",
    ],
    assumed: [
      "One game against each team of the conference.",
      "Single games after the quarter-finals.",
    ],
    stages: () => [
      league("s1", "Conferences", [seeds(1)], { groups: 2 }),
      knockout("s2", "Quarter-finals", [places("s1", 1, 4)], { tie: twoLegs, survivors: 4 }),
      knockout("s3", "Semi-finals and final", [places("s2", 1, 4)]),
    ],
  },
  {
    id: "nfl",
    research: "NFL",
    sport: "American football",
    countries: ["United States"],
    region: "North America",
    category: "League",
    shape: "Conferences",
    teams: 32,
    fits: [16, 64],
    summary: "Eight divisions in two conferences, wild cards, and single games to the Super Bowl.",
    structure:
      "Two conferences of four divisions with four clubs. 17 games each, six of them in the division.",
    advancement:
      "Four division winners and three wild cards per conference. First has a bye, then 2 v 7, 3 v 6, 4 v 5. The conference champions meet in the Super Bowl.",
    points: "Ranked by record. A tied game is half a win.",
    tieBreaks:
      "Games between the clubs, division record, common games, conference record, strength of victory and schedule, points rankings, net points, net touchdowns, coin.",
    differs: [
      "Games between the conferences are left out. Here it is 18 games each: twice in the division and once against the rest of the conference.",
      "Division and conference records, common games and strength of schedule are not tie-breaks in Podium.",
      "The play-offs keep a fixed bracket.",
    ],
    rules: {
      allowDraws: true,
      pointsForWin: 1,
      pointsForDraw: 0.5,
      pointsForLoss: 0,
      tiebreakers: ["points", "headToHead", "goalDifference", "seed"],
    },
    stages: (teams) => [
      ...["AFC", "NFC"].flatMap((name, i) => {
        const id = (n: number) => `s${n * 2 + i + 1}`;
        return [
          league(id(0), name, [half(teams, i === 1)], {
            groups: 4,
            legs: 2,
            crossLegs: 1,
            draw: "POTS",
            groupNames: ["East", "North", "South", "West"].map((d) => `${name} ${d}`),
          }),
          knockout(id(1), `${name} play-offs`, [places(id(0), 1), best(id(0), 2, 3, true)]),
        ];
      }),
      knockout("s5", "Super Bowl", [places("s3", 1), places("s4", 1)]),
    ],
  },
  {
    id: "nhl",
    research: "NHL",
    sport: "Ice hockey",
    countries: ["United States", "Canada"],
    region: "North America",
    category: "League",
    shape: "Conferences",
    teams: 32,
    fits: [16, 64],
    summary: "Four divisions, wild cards, and best-of-seven series all the way.",
    structure: "Two conferences of two divisions.",
    advancement:
      "The first three of each division and two wild cards per conference. Every round is best of seven.",
    tieBreaks:
      "Fewer games played, wins in regulation, wins without shootouts, all wins, points between the clubs, goal difference, goals.",
    differs: [
      "Wins in regulation and overtime are not counted apart in the tie-breaks.",
      "Conference play-offs are set by rank, not by division.",
    ],
    assumed: ["Twice against the own division and once against the other one of the conference."],
    rules: {
      tiebreakers: ["points", "wins", "headToHead", "goalDifference", "goalsFor", "seed"],
    },
    stages: (teams) => [
      ...["Eastern", "Western"].flatMap((name, i) => {
        const id = (n: number) => `s${n * 2 + i + 1}`;
        return [
          league(id(0), `${name} Conference`, [half(teams, i === 1)], {
            groups: 2,
            legs: 2,
            crossLegs: 1,
            groupNames: i === 0 ? ["Atlantic", "Metropolitan"] : ["Central", "Pacific"],
          }),
          knockout(id(1), `${name} play-offs`, [places(id(0), 1, 3), best(id(0), 4, 2, true)], {
            tie: bestOf(7),
          }),
        ];
      }),
      knockout("s5", "Stanley Cup Final", [places("s3", 1), places("s4", 1)], { tie: bestOf(7) }),
    ],
  },
  {
    id: "mlb-postseason",
    research: "Major League Baseball postseason",
    name: "MLB postseason",
    sport: "Baseball",
    countries: ["United States", "Canada"],
    region: "North America",
    category: "Championship",
    shape: "Knockout",
    teams: 12,
    summary: "Six teams of each league, with longer series every round up to the World Series.",
    structure: "A knockout of six teams in each league, then the World Series.",
    advancement:
      "Seeds 1 and 2 have a bye. 3 plays 6 for a match with seed 2, and 4 plays 5 for one with seed 1. The league champions meet in the World Series.",
    seeding: "Three division winners 1 to 3, three wild cards 4 to 6.",
    points: null,
    tieBreaks: null,
    special: ["Best of three, then five, then seven, then seven."],
    differs: [
      "The regular season is not included: teams 1 to 6 of your list are the American League, 7 to 12 the National League.",
    ],
    stages: () => [
      ...["AL", "NL"].flatMap((name, i) => {
        const id = (n: number) => `s${n * 2 + i + 1}`;
        const seed = (n: number) => seeds(i * 6 + n, i * 6 + n);
        return [
          knockout(id(0), `${name} Wild Card Series, 3 v 6`, [seed(3), seed(6)], {
            tie: bestOf(3),
          }),
          knockout(id(1), `${name} Wild Card Series, 4 v 5`, [seed(4), seed(5)], {
            tie: bestOf(3),
          }),
          knockout(
            id(2),
            `${name} Division Series`,
            [seed(1), seed(2), places(id(0), 1), places(id(1), 1)],
            { tie: bestOf(5), survivors: 2 },
          ),
          knockout(id(3), `${name} Championship Series`, [places(id(2), 1, 2)], {
            tie: bestOf(7),
          }),
        ];
      }),
      knockout("s9", "World Series", [places("s7", 1), places("s8", 1)], { tie: bestOf(7) }),
    ],
  },
  grandSlam("wimbledon", "Wimbledon", "England", "Europe"),
  grandSlam("us-open", "US Open", "United States", "North America"),
  grandSlam("roland-garros", "French Open, Roland-Garros", "France", "Europe"),
  grandSlam("australian-open", "Australian Open", "Australia", "Oceania"),
  atpDraw(28, 8, "The first four seeds have a bye."),
  atpDraw(32, 8, "Nobody has a bye."),
  atpDraw(96, 32, "All 32 seeds have a bye."),
  {
    id: "atp-finals",
    research: "ATP Finals",
    sport: "Tennis",
    countries: [],
    region: "World",
    category: "Championship",
    shape: "Groups and knockout",
    teams: 8,
    summary: "Two groups of four, then semi-finals and a final. One defeat is not the end.",
    structure: "Two groups of four, one match against each.",
    advancement: "Group winners meet the runner-up of the other group in the semi-finals.",
    seeding: "Seeds 1 and 2 in different groups; 3/4, 5/6 and 7/8 are drawn in pairs.",
    points: "Ranked by wins.",
    tieBreaks:
      "Matches played, the match between two level players, or for three the share of sets, the share of games, the ranking.",
    special: ["Best of three sets."],
    differs: ["Podium compares set and game difference instead of percentages."],
    rules: { allowDraws: false, pointsForWin: 1, pointsForLoss: 0 },
    stages: () => [
      league("s1", "Groups", [seeds(1)], { groups: 2, draw: "POTS", tie: bestOf(3) }),
      knockout("s2", "Semi-finals and final", [places("s1", 1, 2)], { tie: bestOf(3) }),
    ],
  },
  {
    id: "pro-kabaddi-league",
    research: "Pro Kabaddi League",
    sport: "Kabaddi",
    countries: ["India"],
    region: "Asia",
    category: "League",
    shape: "League and play-offs",
    teams: 12,
    fits: [9, 24],
    summary: "Twelve teams and nine play-off matches, with a way back for almost everyone.",
    structure: "Twelve teams in one table, 18 matches each.",
    advancement:
      "1st plays 2nd for the final. 3rd plays 4th in a mini-qualifier. 5th to 8th play in. Three eliminators and two qualifiers lead to the final.",
    points: "Win 2, loss 0.",
    special: ["A level match is decided by a five-raid shoot-out, a golden raid, then a toss."],
    differs: [EXTRA_OPPONENTS("the league's fixture list")],
    assumed: [
      "Play-ins 5 v 8 and 6 v 7.",
      "Who meets whom in the eliminators comes from an unofficial source.",
    ],
    rules: { allowDraws: false, pointsForWin: 2, pointsForLoss: 0 },
    stages: (teams) => [
      league("s1", "League", [seeds(1)], extra(teams, 7)),
      knockout("s2", "Play-ins", [places("s1", 5, 8)], { survivors: 2 }),
      knockout("s3", "Mini-qualifier", [places("s1", 3, 4)]),
      knockout("s4", "Eliminator 1", [places("s2", 1, 2)]),
      knockout("s5", "Eliminator 2", [places("s3", 2), places("s4", 1)]),
      knockout("s6", "Eliminator 3", [places("s3", 1), places("s5", 1)]),
      knockout("s7", "Qualifier 1", [places("s1", 1, 2)]),
      knockout("s8", "Qualifier 2", [places("s7", 2), places("s6", 1)]),
      knockout("s9", "Final", [places("s7", 1), places("s8", 1)]),
    ],
  },
  {
    id: "afl-finals",
    research: "AFL finals",
    sport: "Australian rules",
    countries: ["Australia"],
    region: "Oceania",
    category: "Championship",
    shape: "Knockout",
    teams: 10,
    summary: "The finals of ten clubs. The first four can lose once and still win.",
    structure: "Five rounds of finals for the first ten clubs of the ladder.",
    advancement:
      "7 plays 10 and 8 plays 9. Then 1 v 4 and 2 v 3, whose losers get another match, and 5 and 6 each play a wildcard winner.",
    seeding: "By ladder place. The lower-placed wildcard winner plays 5th.",
    points: null,
    tieBreaks: null,
    differs: ["The season before the finals is not included: enter clubs in ladder order."],
    stages: () => [
      knockout("s1", "Wildcard round", [seeds(7, 10)], { survivors: 2 }),
      knockout("s2", "Qualifying finals", [seeds(1, 4)], { survivors: 2 }),
      knockout("s3", "Elimination finals", [seeds(5, 6), places("s1", 1, 2)], { survivors: 2 }),
      knockout("s4", "Semi-finals", [places("s2", 3, 4), places("s3", 1, 2)], { survivors: 2 }),
      knockout("s5", "Preliminary and Grand Final", [places("s2", 1, 2), places("s4", 1, 2)]),
    ],
  },
  {
    id: "volleyball-nations-league",
    research: "Volleyball Nations League",
    sport: "Volleyball",
    countries: [],
    region: "World",
    category: "International",
    shape: "League and play-offs",
    teams: 18,
    fits: [9, 32],
    summary: "One table where the number of wins counts first, then a knockout of eight.",
    structure: "18 teams in one table, 12 matches each.",
    advancement: "The first eight play a knockout.",
    seeding: "1 v 8, 2 v 7, 3 v 6, 4 v 5.",
    points: "3 for winning 3-0 or 3-1, 2 for 3-2, 1 for losing 2-3, otherwise 0.",
    tieBreaks:
      "Ranked by wins, then points, set ratio, point ratio, matches between the teams, world ranking.",
    special: ["Best of five sets. A forfeited match counts 0-3."],
    differs: ["Here everyone meets once: 17 matches each instead of 12.", RANKING],
    rules: {
      allowDraws: false,
      pointsForWin: 3,
      pointsForLoss: 0,
      pointsForNarrowWin: 2,
      pointsForNarrowLoss: 1,
      tiebreakers: ["wins", "points", "goalRatio", "gamePointRatio", "headToHead", "seed"],
      walkoverScore: { winner: 3, loser: 0 },
    },
    stages: () => [
      league("s1", "Preliminary phase", [seeds(1)], { tie: bestOf(5) }),
      knockout("s2", "Finals", [places("s1", 1, 8)], { tie: bestOf(5) }),
    ],
  },
  {
    id: "asian-beach-volleyball",
    research: "Asian Beach Volleyball Championships",
    sport: "Beach volleyball",
    countries: [],
    region: "Asia",
    category: "Championship",
    shape: "Groups and knockout",
    teams: 24,
    summary: "Six groups of four. Two thirds go straight through and four play in.",
    structure: "Six groups of four.",
    advancement:
      "The first two of each group and the best two third places reach the round of 16. The other four thirds play one round for the last two places.",
    seeding: "By ranking; at most two teams of one federation.",
    tieBreaks: "Match points, set ratio, point ratio, seeding.",
    differs: ["The limit of teams per federation is up to the organizer."],
    assumed: ["Best of three sets.", "2 points for a win and 1 for a defeat."],
    rules: {
      allowDraws: false,
      pointsForWin: 2,
      pointsForLoss: 1,
      tiebreakers: ["points", "goalRatio", "gamePointRatio", "seed"],
      walkoverScore: { winner: 2, loser: 0 },
    },
    stages: () => [
      league("s1", "Pools", [seeds(1)], { groups: 6, tie: bestOf(3) }),
      knockout("s2", "Play-in", [places("s1", 3)], { survivors: 4, tie: bestOf(3) }),
      knockout("s3", "Knockout", [places("s1", 1, 2), places("s2", 1, 4)], { tie: bestOf(3) }),
    ],
  },
  {
    id: "ehf-champions-league",
    research: "EHF Champions League Men",
    sport: "Handball",
    countries: [],
    region: "Europe",
    category: "Cup",
    shape: "Groups and knockout",
    teams: 24,
    summary: "Six groups, a main round of two groups, quarter-finals and a final weekend.",
    structure: "Six groups of four, then a main round of two groups of six.",
    advancement:
      "The first two of each group carry their results on, and the first four of each main-round group reach the quarter-finals. A final weekend of four teams follows.",
    differs: [
      "Teams that already met play again in the main round, and all their matches count.",
      "Teams that go out do not continue in another competition.",
    ],
    assumed: [
      "Home and away in the groups, the main round and the quarter-finals.",
      "Which three groups meet in the main round.",
    ],
    stages: () => [
      ...twoPaths(24, 3).map((s) => ({ ...s, legs: 2 })),
      ...["Main round I", "Main round II"].map((name, i) =>
        league(`s${i + 3}`, name, [places(`s${i + 1}`, 1, 2)], {
          legs: 2,
          carryOver: "HEAD_TO_HEAD",
        }),
      ),
      knockout(
        "s5",
        "Quarter-finals",
        [1, 2, 3, 4].flatMap((place) => [places("s3", place), places("s4", place)]),
        { tie: twoLegs, survivors: 4 },
      ),
      knockout("s6", "Final weekend", [places("s5", 1, 4)]),
    ],
  },
  {
    id: "ehf-european-league",
    research: "EHF European League Men",
    sport: "Handball",
    countries: [],
    region: "Europe",
    category: "Cup",
    shape: "Groups and knockout",
    teams: 32,
    summary: "Eight groups, home and away, two-legged rounds and a final weekend.",
    structure: "Eight groups of four, home and away.",
    advancement:
      "Play-offs, last 16 and quarter-finals over two legs. Then a final weekend with a match for third place.",
    seeding: "No two teams of one country in a group.",
    points: "Win 2, draw 1, loss 0.",
    tieBreaks:
      "Points between the teams, goal difference between them, then all matches, then lots.",
    special: [
      "Two legs level: goal difference, then penalty throws without extra time.",
      "A withdrawal counts as 0-10.",
    ],
    differs: [
      "Teams that join from the Champions League are left out, and with them the play-off round: the first two of each group meet in the last 16.",
      LOTS,
    ],
    rules: {
      pointsForWin: 2,
      pointsForDraw: 1,
      pointsForLoss: 0,
      tiebreakers: HEAD_TO_HEAD_FIRST,
      walkoverScore: { winner: 10, loser: 0 },
    },
    stages: () => [
      league("s1", "Group phase", [seeds(1)], {
        groups: 8,
        legs: 2,
        draw: "POTS",
        maxPerRegion: 1,
      }),
      knockout("s2", "Last 16 and quarter-finals", [places("s1", 1, 2)], {
        tie: twoLegs,
        survivors: 4,
      }),
      knockout("s3", "Final weekend", [places("s2", 1, 4)], { thirdPlaceMatch: true }),
    ],
  },
  {
    id: "fih-hockey-world-cup",
    research: "FIH Hockey World Cup",
    sport: "Field hockey",
    countries: [],
    region: "World",
    category: "International",
    shape: "Groups and knockout",
    teams: 16,
    summary: "Four pools, a second round of two, then semi-finals and medal matches.",
    structure: "Four pools of four, one match against each, then a second round.",
    advancement:
      "The first two of each pool form two new pools, where the match they already played counts again. The first two there play the semi-finals.",
    seeding: "One team from each of four ranking bands per pool.",
    points: "Win 3, draw 1, loss 0.",
    tieBreaks:
      "Wins, goal difference, goals, results between the teams, field goals, then a shoot-out.",
    differs: [
      "Teams that already met play again in the second round, and both matches count.",
      "Matches for places 5 to 16 are not included.",
      "Field goals and the shoot-out are not tie-breaks in Podium.",
    ],
    rules: {
      pointsForWin: 3,
      pointsForDraw: 1,
      pointsForLoss: 0,
      tiebreakers: ["points", "wins", "goalDifference", "goalsFor", "headToHead", "seed"],
    },
    stages: () => [
      ...twoPaths(16, 2),
      ...["Second round I", "Second round II"].map((name, i) =>
        league(`s${i + 3}`, name, [places(`s${i + 1}`, 1, 2)], { carryOver: "HEAD_TO_HEAD" }),
      ),
      knockout(
        "s5",
        "Medal matches",
        [places("s3", 1), places("s4", 1), places("s3", 2), places("s4", 2)],
        { thirdPlaceMatch: true },
      ),
    ],
  },
  {
    id: "world-curling-championships",
    research: "World Curling Championships",
    sport: "Curling",
    countries: [],
    region: "World",
    category: "International",
    shape: "Groups and knockout",
    teams: 18,
    fits: [8, 32],
    summary: "Two long groups. Their winners wait in the semi-finals.",
    structure: "Two groups of nine, one match against each.",
    advancement:
      "The first three of each group go through: winners to the semi-finals, second against the third of the other group. Losers of the semi-finals play for bronze.",
    seeding: "Groups by world ranking.",
    differs: ["Going down to the qualifier for the last two of each group is not included."],
    assumed: ["1 point for a win and no draws."],
    rules: {
      allowDraws: false,
      pointsForWin: 1,
      pointsForLoss: 0,
      tiebreakers: DIFFERENCE_FIRST,
    },
    stages: () => [
      league("s1", "Round robin", [seeds(1)], { groups: 2 }),
      knockout("s2", "Play-offs", [places("s1", 1, 3)], { thirdPlaceMatch: true }),
    ],
  },
  {
    id: "counter-strike-major",
    research: "Counter-Strike Major",
    sport: "Esports",
    countries: [],
    region: "World",
    category: "Championship",
    shape: "Swiss and knockout",
    teams: 32,
    summary: "Three Swiss stages, three wins to go on, three losses to go out. Then a knockout.",
    structure: "Three Swiss stages of 16 teams. Eight stronger teams join at each later one.",
    advancement:
      "Three wins go on and three losses go out. The last eight play a knockout: 1 v 8, 4 v 5, 2 v 7, 3 v 6.",
    seeding: "By record, then the opponents' records, then the first seeding.",
    points: null,
    tieBreaks: "The opponents' records, then the first seeding.",
    special: ["Matches that decide who goes on or out, and the knockout, are best of three."],
    differs: [
      "Every match is best of three here, also those that decide nothing yet.",
      "The order in which opponents are chosen is close to the published one, not identical.",
    ],
    rules: { allowDraws: false, pointsForWin: 1, pointsForLoss: 0 },
    stages: () => {
      const swiss = {
        kind: "SWISS",
        rounds: 5,
        ending: { type: "RECORD", wins: 3, losses: 3 },
        tie: bestOf(3),
      } as const;
      return [
        newStage("s1", { ...swiss, name: "Stage 1", entries: [seeds(17)] }),
        newStage("s2", { ...swiss, name: "Stage 2", entries: [seeds(9, 16), places("s1", 1, 8)] }),
        newStage("s3", { ...swiss, name: "Stage 3", entries: [seeds(1, 8), places("s2", 1, 8)] }),
        knockout("s4", "Play-offs", [places("s3", 1, 8)], { tie: bestOf(3) }),
      ];
    },
  },
  {
    id: "all-ireland-senior-football",
    research: "All-Ireland Senior Football Championship",
    sport: "Gaelic football",
    countries: ["Ireland"],
    region: "Europe",
    category: "Championship",
    shape: "Knockout",
    teams: 16,
    summary: "A knockout where one early defeat is forgiven.",
    structure: "Four rounds with a second chance, then quarter-finals, semi-finals and a final.",
    advancement:
      "Winners of round 1 meet in 2A and losers in 2B. Losers of 2B are out; losers of 2A meet the winners of 2B in round 3. Winners of 2A meet winners of round 3.",
    seeding: "The eight provincial finalists at home against the eight next best.",
    points: null,
    tieBreaks: null,
    special: ["A drawn final is replayed."],
    differs: [
      "Draws that avoid repeat pairings are not made: opponents are set by rank.",
      "For a replay, enter only the deciding match.",
    ],
    stages: () => [
      knockout("s1", "Round 1", [seeds(1)], { survivors: 8 }),
      knockout("s2", "Round 2A", [places("s1", 1, 8)], { survivors: 4 }),
      knockout("s3", "Round 2B", [places("s1", 9, 16)], { survivors: 4 }),
      knockout("s4", "Round 3", [places("s2", 5, 8), places("s3", 1, 4)], { survivors: 4 }),
      knockout("s5", "Quarter-finals to final", [places("s2", 1, 4), places("s4", 1, 4)]),
    ],
  },
  {
    id: "water-polo-world-cup",
    research: "World Aquatics Water Polo World Cup",
    name: "Water Polo World Cup, Division 1",
    sport: "Water polo",
    countries: [],
    region: "World",
    category: "International",
    shape: "League",
    teams: 8,
    summary: "Two groups, then a new group for the best and one for the rest.",
    structure: "Two groups of four, then two new groups that start from zero.",
    advancement:
      "The first two of each group form the top group, the others the bottom group. The best five reach finals with teams of Division 2 and the host.",
    seeding: "The finals are seeded 1 v 8 and so on.",
    points: "Win 3, win on penalties 2, loss on penalties 1, loss 0.",
    tieBreaks: "Matches between the teams, goal difference, goals, lots.",
    differs: ["The finals with teams of another division need a tournament of their own.", LOTS],
    rules: {
      allowDraws: false,
      pointsForWin: 3,
      pointsForLoss: 0,
      pointsForNarrowWin: 2,
      pointsForNarrowLoss: 1,
      tiebreakers: HEAD_TO_HEAD_FIRST,
    },
    stages: () => [
      league("s1", "First groups", [seeds(1)], { groups: 2 }),
      league("s2", "Bottom group", [places("s1", 3, 4)]),
      league("s3", "Top group", [places("s1", 1, 2)]),
    ],
  },
  {
    id: "softball-world-cup-group",
    research: "WBSC Softball World Cup",
    name: "Softball World Cup, six-team group",
    sport: "Softball",
    countries: [],
    region: "World",
    category: "International",
    shape: "League and play-offs",
    teams: 6,
    fits: [5, 16],
    summary: "One group, then play-offs with a second chance for the first two.",
    structure: "Six teams, one game against each.",
    advancement: "The best four go on, with a second chance for the first two.",
    tieBreaks:
      "Games between the teams, team quality balance, the same with earned runs, batting average, coin.",
    differs: [
      "Team quality balance needs innings, which Podium does not record for softball. Run difference is used instead.",
      LOTS,
    ],
    rules: { tiebreakers: HEAD_TO_HEAD_FIRST },
    stages: pagePlayoffs(["Play-off, 1 v 2", "Play-off, 3 v 4", "Second chance"]),
  },
  {
    id: "netball-world-cup",
    research: "Netball World Cup",
    sport: "Netball",
    countries: [],
    region: "World",
    category: "International",
    shape: "Groups and knockout",
    teams: 16,
    summary: "Four groups, then a cup for the best halves and a plate for the others.",
    structure: "Four groups of four, then two cup groups and two plate groups from zero.",
    advancement:
      "The first two of each group play for the cup, the others for the plate. Play-offs decide the final places.",
    seeding: "Teams cross over between groups.",
    differs: [
      "Cup and plate groups are made by rank, not by the published crossing.",
      "Play-offs for the lower places are not included.",
    ],
    assumed: ["The first two of each cup group meet in the semi-finals."],
    stages: () => [
      league("s1", "Preliminary groups", [seeds(1)], { groups: 4, draw: "POTS" }),
      league("s2", "Plate groups", [places("s1", 3, 4)], { groups: 2, separateWinners: true }),
      league("s3", "Cup groups", [places("s1", 1, 2)], { groups: 2 }),
      knockout("s4", "Medal matches", [places("s3", 1, 2)], { thirdPlaceMatch: true }),
    ],
  },
];
