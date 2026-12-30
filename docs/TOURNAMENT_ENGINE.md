# Tournament engine

Pure functions in `src/engine/`. A tournament is a list of **stages**; each says who enters it.
`design.ts` checks a design, `design-play.ts` creates and advances it. The five ordinary formats keep
their own generators.

## Supported

| Part       | Choices                                                                                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Size       | 2 to 128 teams, up to 12 stages and 1,500 matches                                                                                                                 |
| Stage      | League (1 to 32 groups, everyone meets 1 to 4 times; in one table, then some opponents once more), Swiss, knockout (can stop before a winner), double elimination |
| Who enters | Teams by number, so some can join later; finishing places of an earlier stage; the best teams in one place across groups                                          |
| Matches    | One score, best of 3 to 9, two legs (knockout only) with or without away goals; another rule for the final                                                        |
| Results    | Regular, extra time, penalties, away goals, walkover, no result (shared points)                                                                                   |
| Draw       | By seeding, pots, random, by region; protected top seeds; a limit on teams of one region in a group                                                               |
| Tables     | Points, narrow wins and losses, bonus points, points added or taken away with a reason, results carried over, marked places                                       |
| Cricket    | Overs, all out, targets set after rain, and the net run rate as a tie-breaker                                                                                     |
| Divisions  | Named groups with a winner each, wild cards across groups, matches between groups, one overall table                                                              |
| Swiss      | A fixed number of rounds, or until a number of wins or losses, or until one team leads alone                                                                      |
| Leaving    | A forfeited match; a withdrawn team, whose opponents win the rest or whose results are left out; coming back                                                      |
| Byes       | Given to the strongest in knockouts, to the lowest without one in Swiss; odd groups rest one team a round                                                         |

**Uneven groups** are allowed. "Best third-placed" teams are then compared per match played.

**Order of a league table** is chosen by the organizer from: points, wins, head-to-head, score difference,
score ratio, scored, game points difference or ratio, seeding, name. Head-to-head uses only matches between
the level teams and starts again when that leaves fewer level. **A Swiss table** has a fixed order: points,
Buchholz (points of the opponents), score difference, scored, seeding.

**Net run rate** is runs per over scored minus runs per over conceded, over all matches with a result. A side
that is all out counts as having batted all its overs; a match cut short counts the overs it was cut to; after
a target set by the umpires the first side counts that target less one, in the second side's overs. A match
without a result is left out; a walkover charges the side that gave up its full overs without a run. `19.4` means 19 overs and 4 balls, so it adds up in balls.

**Bonus points** for losing by a small margin or winning by a large one are worked out from the score. Any
other, such as one for four tries, is typed in with the result, up to a limit the organizer sets.

**A Swiss stage by record** stops for a team at its number of wins or losses. Those who are still playing are
paired again until nobody is left, so the number of rounds is not known beforehand, only its maximum.

**When a result changes,** every later place is worked out again. Later results that were played by the
wrong team are reset after asking, or the change is refused, as the organizer chose. The organizer reads what
moved: places in tables, teams in later matches, a Swiss round paired again, another champion. All of it is
kept in the history, with the time. A Swiss round is paired again only when nobody has played in it and the
organizer confirms.

**Withdrawal.** Either results stay and the opponents win what is left, or the team's matches are left out of
the tables as if it had never entered. Which one is right depends on the rules: the Cherwell Cricket League
deletes a team that fails to play two thirds of its matches, the EHF counts walkovers. The organizer decides.

**Interruptions.** Nothing is kept in memory: after every result the whole state is in the database.
A test stops the database connection in the middle of a season, and of a best-of series, in all 16 sports.

### The limit of 1,500 matches

It applies to every format and is checked before any match is made, at the start of a tournament and
in the fixtures preview. Every stage and every round counts, also Swiss rounds that are paired later.
A series or a two-legged tie is one match.

| Format                         | Most teams          | Matches           |
| ------------------------------ | ------------------- | ----------------- |
| League                         | 55                  | 1,485             |
| League over two legs           | 39                  | 1,482             |
| Single or double elimination   | 128                 | 255               |
| Swiss, usual number of rounds  | 128                 | 448               |
| Swiss, 128 teams               | 128                 | 1,472 (23 rounds) |
| 8 groups, two teams each go on | 128                 | 975               |
| 16 groups over two legs, same  | 128                 | 927               |
| Custom                         | All stages together | 1,500             |

A tournament that started before the limit applied to its format keeps working. Only the automatic
schedule waits until at most 1,500 of its matches are left.

## Sports

Defaults in `src/lib/sports.ts`, shown on the home page: football, basketball, volleyball, cricket, tennis,
table tennis, badminton, squash, chess, esports, ice hockey, field hockey, handball, kabaddi, rugby,
baseball. They are common conventions that fill in the form, **not the rules of any federation**. Compare
them with your own rule book, above all the tie-breakers. For what real rule books say, see the
[research catalogue](RESEARCH_CATALOGUE.md).

## Real competitions

`src/lib/competitions/` holds 53 real formats as data. The engine does not know them.

1. A profile states its stages, points and tie-breakers, the number of teams it can be refitted to, and facts with
   their state: confirmed, unofficial, missing or not applicable. Sources and dates come from `research/official.json`.
2. `competitionForm` turns a profile into the same form the designer edits. From there on an import is an ordinary
   tournament: same validation, fixtures, tables and progression.
3. `refitCompetition` fits the stages to another number of teams while they are still the original ones. Stages
   changed by hand are left alone, and the usual checks say what no longer fits.
4. `customChanges` lists how a tournament differs from the original.

Rules the engine lacks are written down per competition and shown before creation. The most frequent ones:
drawing lots; tries, cards or wickets as a tie-breaker; schedules with a different number of matches per
opponent group (NBA, NFL, NHL). Carried-over results work only between teams of the same earlier group.

**Some opponents once more** (since Phase 11). A one-table league can add `extraMeetings`: after every leg,
each team meets that many opponents once more, taken from the first rounds of one more leg. So the IPL is
10 teams, 14 matches each (everyone once, 5 again), The Hundred 8 each, the BBL and PSL 10, the A-League
26 and the Pro Kabaddi League 18. Which opponents come twice is decided by the round-robin rotation, not by
the competition's own groups or draw; every page says so. It needs an even number of teams, so that all play
as often.

**How close is it?** Every competition carries a second label besides its evidence:

| Label                    | Meaning                                                                                                                      | Count |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ----- |
| Same structure in Podium | Stages, match counts, points and order of the table as in the source. Differences are only in details the source leaves open | 18    |
| Close in Podium          | The same stages and number of matches, but some pairings, seedings or tie-breakers are decided differently. They are listed  | 22    |
| Approximation in Podium  | Podium plays a simpler shape: fewer or more matches, a stage left out, or a carry-over that repeats matches. It is listed    | 13    |

The 13 approximations: MLS, Super Rugby Pacific, NBA, FIBA World Cup, NFL, NHL, Volleyball Nations League,
EHF Champions League and European League, FIH Hockey World Cup, World Curling Championships, Water Polo World
Cup, Netball World Cup. The label is in `src/lib/competitions/fidelity.ts`; a test requires that every
competition has one and lists at least one difference.

## Not supported

Found while reading real rules and auditing the engine.

| Area        | Not possible                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Tables      | Halved carried-over points, away goals or bonus points as a table tie-breaker, wickets, tries, fair play, a limit on goal difference    |
| Cricket     | Working out a rain target (type in the umpires' one); a super over's own score; sets of five balls; wickets and runs per wicket         |
| Level teams | Drawing lots and extra deciding matches: teams still level are ordered by seeding. Correct the seeding before the start if this matters |
| Results     | Walkovers have no set scores, so they do not count in set-point totals. Tries and the like are not counted: the bonus is typed in       |
| Leaving     | Leaving results out in a Swiss stage; a replacement team taking over the place of one that left                                         |
| Swiss       | FIDE's Dutch pairing and colour rules; another order of the table                                                                       |
| Draws       | A new draw between knockout rounds; keeping teams that already met apart in a later stage                                               |
| Structure   | Divisions inside conferences; ranking the qualifiers of several groups again as one list; play-offs for every place                     |
| Ties        | A tie made of several different matches (team tennis, badminton team cups); a replay                                                    |
| Between     | Teams arriving from, or leaving for, another tournament. Promotion and relegation are marked, not carried out                           |
| Schedule    | A separate time and court for each leg or set; times for Swiss rounds that are not paired yet; team availability                        |

Workaround: run a team cup as one match per tie with the total as
its score.
