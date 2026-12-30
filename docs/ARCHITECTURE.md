# Architecture

## 1. Layers

```
UI (React) ──► API routes (zod-validated) ──► Services ──► Engine (pure)
                                                 │
                                                 └──► Prisma ──► DB
                                                 └──► SSE hub ──► public viewers
```

- **Engine**: pure functions. Input: plain objects. Output: plain objects. No side effects.
- **Services**: load data from DB, call the engine, persist the result in a transaction, publish an SSE event.
- **API**: thin. Validate, authorize, call a service, return JSON.
- **UI**: renders state; optimistic updates only for result entry.

## 2. Domain model

### Tournament lifecycle (state machine)

```
DRAFT ──► REGISTRATION ──► IN_PROGRESS ──► COMPLETED
   └────────────────────────► ARCHIVED (any state)
```

- DRAFT: name, sport, and format being configured.
- REGISTRATION: teams can be added/removed/reseeded.
- IN_PROGRESS: fixtures generated and locked; teams can no longer change.
- COMPLETED: all matches finished. Changing a result can take it back to IN_PROGRESS.
- ARCHIVED: allowed by the rules, but nothing in the app archives a tournament yet. New ones start in
  REGISTRATION, so DRAFT is not used either.

### Match lifecycle

```
PENDING ──► SCHEDULED ──► LIVE ──► FINISHED
```

- PENDING: one or both participants not yet decided (waiting on earlier matches).
- SCHEDULED: both participants known.
- A match can only move to LIVE or FINISHED when both participants are known.

### Entities

`prisma/schema.prisma` is the source; this is the outline.

```
Tournament { id, slug, name, sport, status, adminTokenHash, pendingTokenHash?, signUpOpen,
             config(JSON) }
Team       { id, tournamentId, name, seed, groupLabel?, region?, rating?, withdrawn,
             voided, adjustments(JSON) }
Stage      { id, tournamentId, order, type(ROUND_ROBIN|GROUP|SWISS|SINGLE_ELIM|DOUBLE_ELIM), config(JSON) }
Match      { id, stageId, round, position, bracket(WINNERS|LOSERS|GRAND_FINAL)?,
             homeTeamId?, awayTeamId?, homeSource(JSON)?, awaySource(JSON)?,
             status, homeScore?, awayScore?, games(JSON)?, winnerTeamId?,
             decidedBy(REGULAR|EXTRA_TIME|AWAY_GOALS|PENALTIES|REVISED_TARGET|NO_RESULT|WALKOVER)?,
             details(JSON)?, scheduledAt?, venueId?, version }
Venue      { id, tournamentId, name }
Change     { id, tournamentId, kind, teamId?, matchId?, detail(JSON), by?, at }
Helper     { id, tournamentId, name, role(SCORER|ORGANIZER), tokenHash, createdAt }
SignUp     { id, tournamentId, name, createdAt }
```

- `config` holds the format and its rules, checked with zod (`src/lib/tournament-config.ts`). A custom
  format's stages are in `config.custom` (`Design` in `src/engine/design.ts`).
- One stage of a design becomes one `Stage` row per group; its `config` says which stage it came from.
- `homeSource` / `awaySource` say where a participant comes from: a team, the winner or loser of a
  match, or a finishing place of an earlier stage. A tournament is therefore a graph of matches.
- `games` holds the sets or legs. `homeScore`/`awayScore` are then sets won, or the total of both legs.
- `region` and `rating` are used by draws only.
- `details` holds overs and typed-in bonus points. `adjustments` are points added or taken away, each with a
  reason and the stage it belongs to. Net run rate and every total are worked out from these, never stored.
- `Change` is the history: what was before, what came after, and what it moved further on. It is written in the
  same transaction as the change. `by` is the name of the helper who made it, empty for the owner.

## 3. Engine modules

A custom format goes `checkDesign` → `planDesign` → `settleDesign` after every result. The five ordinary
formats use the generators below directly. What each part can and cannot do is in
[TOURNAMENT_ENGINE](TOURNAMENT_ENGINE.md).

### 3.0 design, design-play, draw, tie

- `checkDesign(design, teamCount)` lists the problems in words for an organizer, and for each stage how
  many teams enter, how many matches it has and where every place leads. The diagram and the sentences
  in the app are drawn from this result, and a test plays designs to check that it is true.
- `design-play.ts` creates the matches of each stage and, after a result, fills the places that are
  now decided, pairs the next Swiss round and replaces rounds whose teams changed.
- `draw.ts` places teams by seeding, pots, at random or by region from a stored seed.
- `tie.ts` decides a match played over several games or legs.

### 3.1 round-robin

`generateRoundRobin(teamIds, { legs?, seed? }) -> { fixtures, byes, rounds }`

- Circle method: fix team 0, rotate the rest each round.
- Odd team count: add a `null` bye slot; matches against it are dropped and recorded as byes.
- Home/away balancing: alternate home advantage so no team has more than one consecutive home or away game where possible.
- Second leg mirrors the first with home/away swapped.
- Properties to test: every pair meets exactly `legs` times; no team plays twice in a round; rounds = n-1 (even n) or n (odd n).

### 3.2 seeding

`seedBracket(size) -> number[]` returns standard seed order (e.g. size 8: `[1,8,4,5,2,7,3,6]`) so top seeds are separated until late rounds.

- Bracket size = next power of two >= team count.
- Byes go to the highest seeds.
- Test: seeds 1 and 2 can only meet in the final; seed 1 vs 8 in round one for size 8.

### 3.3 single-elimination

`generateSingleElimination(teams, { thirdPlaceMatch? }) -> Match[]`

- Rounds = log2(size). Each non-first-round match has `homeSource`/`awaySource` pointing at feeder matches.
- Byes: the team auto-advances; the bye match is marked FINISHED with that winner.

### 3.4 double-elimination

`generateDoubleElimination(teams) -> Match[]`

- Winners bracket as above. Losers bracket alternates: a "drop-down" round (losers from the winners round join) then a "consolidation" round (losers-bracket survivors play each other).
- Grand final, with optional bracket reset if the losers-bracket champion wins the first grand final.
- Losers routed from winners round R to a defined losers round, with a reversal pattern to avoid immediate rematches.

### 3.5 group-knockout

`generateGroupKnockout(teams, { groups, advancePerGroup }) -> Stage[]`

- Snake-draft teams into groups by seed.
- Each group is a round-robin stage.
- Knockout stage participants use `{type:"groupRank", group:"A", rank:1}` sources, resolved once groups finish.
- Cross-group pairing rule so same-group teams do not meet in round one (A1 vs B2, B1 vs A2).

### 3.6 standings and tiebreakers

`computeStandings(teams, matches, config) -> StandingRow[]`

- Row: played, won, drawn, lost, for, against, diff, points.
- Tiebreaker chain is configurable, applied in order: `points -> headToHead -> goalDifference -> goalsFor -> wins -> seed -> alphabetical` by default; ratios and game points are available for sports with sets.
- Head-to-head among 3+ tied teams is computed on a mini-table of only the tied teams' matches against each other, and re-applied recursively if still tied.
- Net run rate, bonus points and adjustments are worked out there too (`net-run-rate.ts`).
- Deterministic: the final fallback guarantees a total order.

### 3.7 propagation

`propagate(matches) -> { matches, invalidated: MatchId[] }`

- Walks the match DAG in topological order, resolving each `homeSource`/`awaySource` from finished upstream matches.
- If a result is **edited** and downstream participants change:
  - Downstream matches that have no result are simply re-resolved.
  - Downstream matches that already have results are reported in `invalidated`. The service layer applies the configured policy: `RESET_DOWNSTREAM` (default, requires organizer confirmation) or `BLOCK_EDIT`.
- Pure and idempotent: running it twice gives the same output.

### 3.8 scheduler

`scheduleMatches(matches, { venues, slots, minRestSlots }) -> Assignment[]`

- Constraint satisfaction: a team cannot play in two matches in the same slot, needs `minRestSlots` between its matches, and a venue hosts one match per slot.
- Matches must respect dependency order (a round cannot be scheduled before its feeders).
- Greedy algorithm with "most constrained match first" ordering; report unscheduled matches rather than failing silently.
- Each waiting match keeps its count of options. A placement changes the count of most matches by one, and only the matches of the two teams are counted again, so 1,485 matches take about 0.2 s. `npm run bench` measures it.

### 3.9 swiss

`pairSwissRound(teams, previousMatches, config, { round, stageId, idPrefix }) -> { matches, rematches }`

- Rounds are paired one at a time from the standings so far (Monrad style): rank by points, then
  Buchholz, then seed; pair neighbours, so teams meet others on similar scores.
- Depth-first search with backtracking avoids every repeat meeting. If none is possible, fall back
  to the fewest rematches and report them (never fail).
- Odd count: the lowest-ranked team without a bye sits out and gets a win.
- A Swiss stage can also end by record (a number of wins or losses) or when one team leads alone.
- `swissStandings`: points (a bye counts as a win), then Buchholz (sum of opponents' points), goal
  difference, goals scored, seed and id.
- The service pairs round 1 at start and each next round in the same transaction that completes
  the previous one, up to `swissRounds` (default ceil(log2 n)). Pairings already made are never
  redone when an earlier result is edited.

## 4. Services layer

- `createTournament`, `changeFormat`, `addTeams`, `removeTeam`, `renameTeam`, `reorderTeams`
- `setWithdrawn`: gives walkovers for every open match of a team, now and as later matches fill, and can leave
  its results out of the tables; on its return the missed matches can be opened again
- `setAdjustments`: points added or taken away; places that change go through the same checks as a result
- `listChanges`: the latest 200 entries of the history, for organizers only
- `clearResult`, `forfeitMatch`, `setMatchStatus`, `scheduleTournament`, and replacing the admin link
- `startTournament`: runs the right generator, persists stages and matches in one transaction, sets status IN_PROGRESS
- `recordResult(matchId, scores)`: validates, persists, calls `propagate`, applies changes, publishes SSE event, all in one transaction
- `editResult`: same as above, with invalidation policy
- `removeTournament`: deletes it with everything that belongs to it, after checking code and name again
- `getPublicView(slug)`: matches plus derived standings, safe for public exposure (no admin token)

**One change at a time per tournament.** Every service that changes a tournament runs inside
`changeTournament` (`src/server/db.ts`). Its first statement writes the tournament's own row, so the
database makes other changes to that tournament wait until this one is saved, undone or its connection
is lost. Each change therefore reads what the one before it saved. A new service that changes a
tournament must use it too, and must read whatever it decides on inside it.

- PostgreSQL: a row lock, so other tournaments and all readers go on. It holds for every server instance
  and lasts for one transaction, which also suits a pooler in transaction mode. A change waits for the
  lock for at most 10 seconds, then gets 503 `BUSY` with nothing saved.
- SQLite: Prisma starts every transaction with `BEGIN IMMEDIATE`, which takes the whole file. The app
  has one connection to it, and everybody waits in line for it: a change for at most 15 seconds, then 503 `BUSY`;
  a reader until the change before it is done (2 seconds for the largest schedule, usually far less). With more
  connections the waiting ones blocked every thread of Prisma's engine.
- No deadlock between two changes: both take the tournament's row first.

**One public view for many readers.** `publishedView` (`src/server/services/public-view.ts`) keeps finished
views in memory, at most 10 million characters, least recently used out first. Every read still asks the
database for one small row, the `revision` of the tournament, and builds the view again only when that is
new. `changeTournament` raises it in the same transaction as the change, so a kept view is never out of
date, whichever server made the change, and no server has to tell the others. A view is only kept, or
sent, when the revision was the same before and after reading it: nobody sees half of a change (after five
tries under constant changes it settles for the latest it read, and does not keep it). Admin answers and
errors are never kept.

**Limits** (`src/server/api/rate-limit.ts`): the server's own count first, then one
`INSERT ... ON CONFLICT` in the table `RateLimit`. It runs outside the transaction of the change, so it
never waits for a tournament. Rules: [SECURITY.md](SECURITY.md#limits).

## 5. Real-time

- SSE hub keyed by tournament slug behind a `PubSub` interface: in memory by default, Redis pub/sub when `REDIS_URL` is set (`src/server/events.ts`, `src/server/redis-pubsub.ts`). `recordResult` publishes `{type:"match_updated", matchIds}` after commit.
- Public page opens `EventSource('/api/t/{slug}/events')`. On every event, and each time it connects, it refetches the view (simple and consistent), with polling fallback.
- Several server instances need Redis to see each other's events; without it, viewers catch up by polling. A removed tournament sends `tournament_removed` and ends the stream.

**Before the scripts arrive** a page made by the server can already be typed into. React does not report that text and
would wipe it, so `useEarlyChange` (in `TextInput`, `Select` and the other fields such pages have) hands it to `onChange`
once, when React takes over.

## 6. Security

- Admin token: 32 random bytes, shown once, stored as SHA-256 hash, compared in constant time.
- All write endpoints require the token. Public endpoints are read-only.
- The token sits after `#` in the link, which browsers never send. Replacing it takes two steps, so a lost reply locks nobody out.
- Limits hold across servers and ignore addresses that a client only claims. Requests over 100 KB are refused before they are validated.
- Helpers have codes of their own with a role, checked like the owner's: on arrival and again inside the change. A route is for the owner alone unless it names a lower role (`requireAdmin`).
- A backup file (`src/lib/backup.ts`) is foreign input: restoring checks every reference and builds the public page before it saves.
- Never expose admin token hash or internal IDs that are not needed.

## 7. Testing strategy

- **Engine**: unit tests plus property-based tests (fast-check) for invariants (every pair meets, no double-booking, seeds separated), and random designs played to the end.
- **Services**: integration tests against a temporary SQLite database, and the same tests on PostgreSQL.
- **E2E (Playwright)**: create tournament, add teams, start, enter results, view public page.
