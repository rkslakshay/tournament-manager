# Tournament engine

Pure functions in `src/engine/`. A tournament is a list of **stages**; each says who enters it.
`design.ts` checks a design, `design-play.ts` creates and advances it. Ordinary formats keep their
own generators.

| Part       | Choices                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| Stage      | League (one or more groups), Swiss, knockout, double elimination                                      |
| Who enters | Seeds, finishing places of an earlier stage, or the best teams in one place across groups             |
| Matches    | Single, best of N, two legs (knockout only), with or without away goals                               |
| Draw       | Seeded, pots, random, by region. The seed is stored, so a draw can be repeated                        |
| Tables     | Points incl. narrow wins and losses, ordered tie-breakers, carried-over results, promotion/relegation |

Ready-made designs: `src/lib/design-templates.ts`. Sport defaults: `src/lib/sports.ts`, kept apart from
the engine. They are common conventions: check them against your own rule book.

## Not supported

- Swiss that ends for a team at three wins or three losses; every team plays the same rounds.
- Halved carried-over points, bonus points, points deductions, cricket net run rate.
- Drawing lots: teams still level are ordered by seed.
- A separate time and court for a second leg.
- Taking places from one particular group only.
