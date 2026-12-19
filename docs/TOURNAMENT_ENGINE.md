# Tournament engine

Pure functions in `src/engine/`. A tournament is a list of **stages**; each says who enters it.
`design.ts` checks a design, `design-play.ts` creates and advances it. The five ordinary formats keep
their own generators.

## Supported

| Part       | Choices                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| Size       | 2 to 128 teams, up to 8 stages and 1,500 matches                                                                         |
| Stage      | League (1 to 32 groups, everyone meets 1 to 4 times), Swiss, knockout (can stop before a winner), double elimination     |
| Who enters | Teams by number, so some can join later; finishing places of an earlier stage; the best teams in one place across groups |
| Matches    | One score, best of 3 to 9, two legs (knockout only) with or without away goals; another rule for the final               |
| Results    | Regular, extra time, penalties, away goals, walkover                                                                     |
| Draw       | By seeding, pots, random, by region; protected top seeds; a limit on teams of one region in a group                      |
| Tables     | Points, narrow wins and losses, results carried over (all, or only between teams that meet again), marked places         |
| Leaving    | A forfeited match; a withdrawn team, whose opponents win the rest                                                        |
| Byes       | Given to the strongest in knockouts, to the lowest without one in Swiss; odd groups rest one team a round                |

**Uneven groups** are allowed. "Best third-placed" teams are then compared per match played.

**Order of a league table** is chosen by the organizer from: points, wins, head-to-head, score difference,
score ratio, scored, game points difference or ratio, seeding, name. Head-to-head uses only matches between
the level teams and starts again when that leaves fewer level. **A Swiss table** has a fixed order: points,
Buchholz (points of the opponents), score difference, scored, seeding.

**When a result changes,** every later place is worked out again. Later results that were played by the
wrong team are reset after asking, or the change is refused, as the organizer chose. A Swiss round already
paired stays paired unless the teams in the stage change.

**Interruptions.** Nothing is kept in memory: after every result the whole state is in the database.
A test stops the database connection in the middle of a season, and of a best-of series, in all 16 sports.

## Sports

Defaults in `src/lib/sports.ts`, shown on the home page: football, basketball, volleyball, cricket, tennis,
table tennis, badminton, squash, chess, esports, ice hockey, field hockey, handball, kabaddi, rugby,
baseball. They are common conventions that fill in the form, **not the rules of any federation**. Compare
them with your own rule book, above all the tie-breakers. For what real rule books say, see the
[research catalogue](RESEARCH_CATALOGUE.md).

## Not supported

Found while reading real rules and auditing the engine.

| Area        | Not possible                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Tables      | Net run rate, bonus points for tries or goals, points deductions, halved carried-over points, away goals as a table tie-breaker              |
| Level teams | Drawing lots and extra deciding matches: teams still level are ordered by seeding. Correct the seeding before the start if this matters      |
| Results     | "No result" matches; an abandoned match needs a score, or stays open. Walkovers have no set scores, so they do not count in set-point totals |
| Leaving     | Deleting a withdrawn team's results, as FIH pools, BWF groups and the USTA do. Podium keeps them and gives walkovers, as the EHF does        |
| Swiss       | Ending at three wins or three losses; FIDE's Dutch pairing and colour rules; another order of the table                                      |
| Draws       | A new draw between knockout rounds; keeping teams that already met apart in a later stage                                                    |
| Structure   | Divisions and conferences in one table; places from one particular group; play-offs for every place; more than one champion                  |
| Ties        | A tie made of several different matches (team tennis, badminton team cups); a replay                                                         |
| Between     | Teams arriving from, or leaving for, another tournament. Promotion and relegation are only marked                                            |
| Schedule    | A separate time and court for each leg or set; times for Swiss rounds that are not paired yet; team availability                             |

Workarounds: play divisions as separate groups, and run a team cup as one match per tie with the total as
its score.
