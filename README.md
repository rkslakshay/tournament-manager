# Podium

Run a tournament of any shape, in minutes. An organizer names the sport, picks a format or builds
one from stages, and pastes in the teams. Podium draws the fixtures, and every result updates tables
and brackets at once, including byes, second chances, qualifiers and corrections made later. Players
and fans follow a public page that updates live, with no sign-up.

**Live demo:** not deployed yet (see the [deployment guide](docs/DEPLOYMENT.md)). Locally, `npm run db:seed`
creates six demo tournaments: `/t/demo-league`, `/t/demo-cup`, `/t/demo-world-cup`, `/t/demo-swiss`,
`/t/demo-premier-t20` (league, then play-offs with a second chance) and `/t/demo-shuttle-open` (Swiss,
then a best-of-three knockout).

**Status:** tested on one computer and in GitHub Actions, never on a real host. Meant for small, friendly
competitions. Read [what is missing](PRODUCTION_READINESS.md) and [the known risks](docs/SECURITY.md#known-risks-honestly)
before you put it on the internet.

![Demo: an organizer enters results on the left while the public page updates live on the right](docs/demo.gif)

## Features

- **Five ordinary formats.** Round robin (one or two legs), single elimination (optional third-place
  match), double elimination (optional second grand final), groups + knockout, and Swiss.
- **Custom formats.** Up to twelve stages, each a league or groups, Swiss, knockout or double
  elimination. Any finishing place can lead to any later stage, and the best third-placed teams can
  go through. Fifteen ready-made shapes to start from, a diagram that shows who goes where, and
  problems explained in plain words before you start.
- **Real competitions to start from.** 53 formats, from the Premier League and the T20 World Cup to
  Wimbledon, with sources, season and what could not be confirmed. 22 are verified in full, 31 in part.
  Change anything, see how it differs from the original, and save it as your own template.
- **16 sports.** Choosing one fills in its common rules: points, sets or legs, tie-breakers,
  walkover score. Everything can be changed. Any other sport works too.
- **Matches as they are really played.** One score, best of 3 to 9 with the score of every set, or
  two legs; extra time, penalties, away goals, walkovers, and points for narrow wins and losses.
- **Fair draws.** By seeding, from pots, at random, or by region, with protected seeds and a limit on
  teams from one region. The draw's seed is stored, so it can be checked afterwards.
- **Tables that are never stored.** Always worked out from results, with an ordered list of
  tie-breakers, head-to-head applied again among teams still level.
- **Safe corrections.** Changing a result re-resolves every later match. If one was already played by
  the wrong team, the organizer is asked first (or the edit is blocked). Two people editing at once
  are caught.
- **Cricket as it is scored.** Overs, all out, rain targets and matches without a result; the net run
  rate is worked out from them.
- **Bonus points, deductions, divisions.** Points for a close loss, a big win or what your rules say; points
  taken away with a public reason; divisions with their own winners, wild cards and an overall table.
- **Withdrawals.** Opponents win what is left, or the team's results are left out, as your rules say.
  A team can come back and play what it missed.
- **A history of changes.** Results, corrections, withdrawals and point changes, with what they moved in
  tables and later rounds. For organizers only.
- **Helpers with links of their own.** Scorekeepers enter results only; co-organizers do nearly everything. The
  owner stops one link without the others, and the history says who changed what.
- **Teams sign up themselves.** On the public page, if the organizer opens it; nobody is shown before being accepted.
- **Yours to keep.** Download a tournament as a file, restore it, or start the next edition with the same teams.
- **Built for match day.** Matches to play first, with court and time; clear a wrong result; correct a
  team name; an auto-scheduler for venues and rest; CSV export.
- **Live public page.** Standings, fixtures, bracket and the format in pictures and words. Follow one
  team and share its page. On a phone a bracket is read one round at a time. Dark mode, link previews.
- **No accounts.** A private admin link, of which only a SHA-256 hash is stored, and which can be
  replaced if it leaks. Organizers can remove a tournament for good, and a privacy page says what is stored.

What the engine cannot do is listed in [TOURNAMENT_ENGINE](docs/TOURNAMENT_ENGINE.md#not-supported).

## Screenshots

![Landing page](docs/screenshots/home.png)

| Starting from a real competition                          | Before it is created                                 |
| --------------------------------------------------------- | ---------------------------------------------------- |
| ![Competition library](docs/screenshots/competitions.png) | ![Import review](docs/screenshots/import-review.png) |

| Building a format                          | The format, as everybody sees it               |
| ------------------------------------------ | ---------------------------------------------- |
| ![Designer](docs/screenshots/designer.png) | ![Format tab](docs/screenshots/format-tab.png) |

| Organizer result entry                            | Group standings with qualification places          |
| ------------------------------------------------- | -------------------------------------------------- |
| ![Admin result entry](docs/screenshots/admin.png) | ![Group standings](docs/screenshots/standings.png) |

| Knockout bracket                                  | Double elimination                                                     |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| ![Knockout bracket](docs/screenshots/bracket.png) | ![Double-elimination bracket](docs/screenshots/double-elimination.png) |

| Cricket with net run rate                                | Entering a cricket result                                         |
| -------------------------------------------------------- | ----------------------------------------------------------------- |
| ![Net run rate table](docs/screenshots/net-run-rate.png) | ![Entering a cricket result](docs/screenshots/cricket-result.png) |

| One team's fixtures on a phone                                     | A bracket on a phone                                       |
| ------------------------------------------------------------------ | ---------------------------------------------------------- |
| ![Team page on a phone](docs/screenshots/team-fixtures-mobile.png) | ![Bracket on a phone](docs/screenshots/bracket-mobile.png) |

| Mobile public page                                 | Dark mode                                            |
| -------------------------------------------------- | ---------------------------------------------------- |
| ![Mobile public page](docs/screenshots/mobile.png) | ![Dark mode bracket](docs/screenshots/dark-mode.png) |

Screenshots and the GIF are generated from the seeded demo data with `npm run screenshots` and
`npm run demo-gif`. They are from 24 December 2026, before the link **Privacy and contact** was added at the bottom of
every page.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    Admin["Admin page<br/>(token in localStorage)"]
    Public["Public page<br/>(EventSource)"]
  end
  subgraph "Next.js server"
    API["API routes<br/>zod validation · admin guard · rate limit"]
    Services["Services<br/>one transaction per write"]
    Engine["Engine (pure TypeScript)<br/>stages · draws · propagation · standings · scheduler"]
    Hub["Pub/sub hub<br/>(in memory, or Redis)"]
  end
  DB[("SQLite (dev)<br/>PostgreSQL (prod)")]

  Admin -- "PUT result (Bearer token)" --> API
  Public -- "GET view" --> API
  API --> Services
  Services --> Engine
  Services --> DB
  Services -- "publish after commit" --> Hub
  Hub -- "SSE: match_updated" --> Public
```

- **Engine** (`src/engine/`): pure functions, with no database, network, clock or unseeded
  randomness. Brackets are a graph of matches whose slots point at sources ("winner of match X",
  "group A, 1st", "Super Eights, 2nd"). `propagate` resolves them in dependency order and reports results that an edit
  invalidates.
- **Services** (`src/server/services/`): load, call the engine, persist in one transaction, then
  notify viewers.
- **API** (`src/app/api/`): thin handlers that validate with zod, authorize, call a service.
- **UI** (`src/app`, `src/components`): server-rendered pages hydrated into live client components.
  The admin page previews fixtures in the browser with the same engine code.

Further reading: [ARCHITECTURE](docs/ARCHITECTURE.md), [TOURNAMENT_ENGINE](docs/TOURNAMENT_ENGINE.md),
[DESIGN](docs/DESIGN.md), [RESEARCH_CATALOGUE](docs/RESEARCH_CATALOGUE.md) (how real competitions work),
[CODE_TOUR](docs/CODE_TOUR.md), [INTERVIEW_NOTES](docs/INTERVIEW_NOTES.md),
[DEPLOYMENT](docs/DEPLOYMENT.md).

## Tech stack

| Layer      | Choice                                                                           |
| ---------- | -------------------------------------------------------------------------------- |
| Language   | TypeScript (strict, `noUncheckedIndexedAccess`)                                  |
| Framework  | Next.js 15 (App Router), React 19                                                |
| UI         | Tailwind CSS v4, hand-written components, Archivo typeface (self-hosted)         |
| Data       | Prisma 6: SQLite in development, PostgreSQL in production                        |
| Validation | zod, shared by API and forms                                                     |
| Real-time  | Server-Sent Events; Redis pub/sub across instances (`ioredis`, optional)         |
| Testing    | Vitest + fast-check (property-based), Playwright, embedded PostgreSQL            |
| Deploy     | Vercel + Neon (configured, see [DEPLOYMENT](docs/DEPLOYMENT.md)), GitHub Actions |

## Getting started

Requires Node.js 24.

```bash
npm install            # also runs `prisma generate`
cp .env.example .env   # DATABASE_URL for the local SQLite file
npm run db:migrate     # create the local database
npm run db:seed        # optional: six demo tournaments (prints their admin links)
npm run dev            # http://localhost:3000
```

**Updating with tournaments in your local database?** Do not run `npm run db:migrate` on it: follow
[Migrations](docs/DEPLOYMENT.md#migrations), which works on a copy.

Create a tournament at `/new`, save the admin link it shows, add teams, start, and enter results.
Open the public link in another window to watch it update.

## Testing

| Command                              | What runs                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `npm test`                           | 876 unit and integration tests (Vitest; each integration file gets a fresh SQLite database)       |
| `npm run test:cov`                   | The same with coverage; CI fails if engine coverage drops below 90%                               |
| `npm run bench`                      | How long the scheduler takes for leagues of 16 to 55 teams                                        |
| `npm run test:pg`                    | The server integration suites against a real, throwaway PostgreSQL 17 (production migrations)     |
| `npm run test:e2e`                   | Playwright on a production build, desktop and mobile (run `npx playwright install chromium` once) |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit`                                                                           |

Measured on 26 December 2026: **876 unit and integration tests, 349 server tests on PostgreSQL 17 and
165 browser runs passing; engine coverage 100% of lines and 95.2% of branches**. Details and dates:
[TEST_REPORT](docs/TEST_REPORT.md). Highlights:

- **Property-based tests** (fast-check) for the invariants that matter:
  - every pair meets exactly once per leg;
  - seeds 1 and 2 can only meet in the final;
  - double elimination knocks every team out after exactly two losses;
  - Swiss never repeats a pairing;
  - propagation is idempotent;
  - random multi-stage designs can be played to one champion, with exactly as many matches as the
    diagram promises;
  - the scheduler never double-books;
  - CSV escaping round-trips.
- **Every API route** is tested for success, bad input, missing or wrong token and state conflicts;
  a test fails if a route is added without tests.
- **Real shapes.** The match counts of seven real competitions, taken from their rules, are checked
  against the engine. A season is played in all 16 sports, with a restart in the middle.
- **Accessibility.** axe-core (WCAG 2 A and AA rules) on the main pages, light and dark. The design is described in [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md).
- **A two-browser E2E test** proves a result entered by the organizer appears on a viewer's open page
  without a reload.

## Other scripts

| Command                | What it does                                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate`   | Make migrations, or create a new local database. Not for one you want to keep: [Migrations](docs/DEPLOYMENT.md#migrations) |
| `npm run db:seed`      | Create or replace the demo tournaments                                                                                     |
| `npm run db:pg:schema` | Regenerate the production PostgreSQL schema from the SQLite one                                                            |
| `npm run build:prod`   | Production build against PostgreSQL (used by Vercel)                                                                       |
| `npm run screenshots`  | Regenerate `docs/screenshots/` from seeded demo data                                                                       |
| `npm run inspection`   | Photograph every page, desktop and phone, into `docs/inspection/`                                                          |
| `npm run demo-gif`     | Re-record `docs/demo.gif`                                                                                                  |

## API

JSON over REST. Write endpoints need `Authorization: Bearer <adminToken>`. Errors look like
`{ "error": { "code", "message", "details?" } }` with a matching HTTP status. Requests over 100 KB are refused.

| Method | Path                                     | Auth                | Purpose                                                                                                                                  |
| ------ | ---------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/tournaments`                       | none (rate-limited) | Create; returns `{ slug, adminToken }`                                                                                                   |
| GET    | `/api/t/:slug`                           | none                | Public view: teams, matches, derived standings                                                                                           |
| DELETE | `/api/t/:slug`                           | admin               | Remove the tournament for good `{ name }`                                                                                                |
| GET    | `/api/t/:slug/events`                    | none                | Server-Sent Events: `match_updated`, `tournament_updated`, `tournament_removed`                                                          |
| POST   | `/api/t/:slug/teams`                     | admin               | Add teams `{ names: [] }`, each a name or `{ name, region?, rating? }`                                                                   |
| DELETE | `/api/t/:slug/teams/:teamId`             | admin               | Remove a team (before start)                                                                                                             |
| PATCH  | `/api/t/:slug/teams/:teamId`             | admin               | Correct a team name `{ name }`, also after the start                                                                                     |
| PUT    | `/api/t/:slug/teams/order`               | admin               | Reseed `{ teamIds: [] }`                                                                                                                 |
| PUT    | `/api/t/:slug/teams/:teamId/withdrawn`   | admin               | `{ withdrawn, voidResults?, reopen?, confirmReset? }`: leave or come back                                                                |
| PUT    | `/api/t/:slug/teams/:teamId/adjustments` | admin               | `{ adjustments: [{ points, reason, stage }], confirmReset? }`                                                                            |
| GET    | `/api/t/:slug/history`                   | admin               | The latest 200 changes and what each one moved                                                                                           |
| PUT    | `/api/t/:slug/format`                    | admin               | Change the format `{ config }` (before start)                                                                                            |
| GET    | `/api/t/:slug/admin-link`                | admin               | Check that a code is valid                                                                                                               |
| POST   | `/api/t/:slug/admin-link`                | admin               | Prepare a replacement code                                                                                                               |
| PUT    | `/api/t/:slug/admin-link`                | new code            | Activate it; every older code stops working                                                                                              |
| POST   | `/api/t/:slug/start`                     | admin               | Generate fixtures and lock teams                                                                                                         |
| PUT    | `/api/t/:slug/matches/:matchId/result`   | admin               | `{ homeScore, awayScore }` or `{ games }`, plus `decidedBy?`, `winnerTeamId?`, `innings?`, `bonus?`, `expectedVersion?`, `confirmReset?` |
| PUT    | `/api/t/:slug/matches/:matchId/forfeit`  | admin               | `{ teamId }` forfeits; the opponent wins by walkover                                                                                     |
| POST   | `/api/t/:slug/matches/:matchId/clear`    | admin               | Remove a result entered by mistake `{ expectedVersion, confirmReset? }`                                                                  |
| PUT    | `/api/t/:slug/matches/:matchId/status`   | admin               | Mark a match `LIVE` or back to `SCHEDULED`                                                                                               |
| POST   | `/api/t/:slug/schedule`                  | admin               | Auto-schedule `{ venues, startTime, slotMinutes, minRestSlots }`                                                                         |

## Design decisions

- **Derive, don't store.** Standings are computed from results and never stored in the database, so they can never
  disagree with the results. A server keeps a finished view only until the tournament changes.
- **Sources instead of hard-coded brackets.** Each match declares where its participants come
  from. One propagation function handles byes, losers brackets, group qualifiers, the grand-final
  reset and edits after the fact.
- **Admin links instead of accounts.** No sign-up friction. Tokens are hashed and compared in
  constant time, and write endpoints are rate-limited.
- **SSE instead of WebSockets.** Viewers only receive. On an event they refetch the whole view,
  which is simple and always consistent, even after missed events.
- **Swiss rounds paired on demand.** Each round is paired when the previous one finishes, with a
  backtracking search that guarantees no rematch whenever one is possible.

## Known limitations

Plain statements, so nobody overclaims:

- See [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) for costs, safety gaps and free-tier limits.
- **Not deployed yet.** The Vercel + Neon configuration exists but has never run in production.
- **Safari and real phones are untested.** GitHub Actions tests Chromium only. Firefox and Playwright's WebKit pass
  on one quiet computer; on a busy one WebKit runs have failed ([TEST_REPORT](docs/TEST_REPORT.md)).
- **Live updates across serverless instances need Redis.** Without `REDIS_URL`, viewers on another
  instance catch up within about 30 seconds. The Redis adapter is tested with `ioredis-mock`, not
  against a live Redis server.
- **Limits against misuse are simple.** Creating and changing is counted across servers, reading per
  server ([SECURITY](docs/SECURITY.md#limits)).
- **Removing a tournament cannot be undone** without a backup of the database.
- **Not every rule in sport fits.** Rain targets, replays, team ties and others are listed in
  [TOURNAMENT_ENGINE](docs/TOURNAMENT_ENGINE.md#not-supported). Sport defaults are common conventions,
  not any federation's rule book.
- **Real competitions are copies of a season's format**, read by Claude on the date shown, not by an
  official. Formats change; compare them with the current rules. Podium is not connected with any of them.
- **Swiss pairing is Monrad-style** (neighbours in the ranking), not the FIDE Dutch system;
  colours are balanced only by home-game count. The shoot-out score itself is not stored, only
  its winner.
- **Accounts are not built.** The dashboard lists your tournaments on the device you used; elsewhere
  you need the admin link. Whoever runs the site can replace a lost one.
- **Next.js 15 and Prisma 6 are not the newest major versions.** `npm audit` found nothing on 26 December
  2026, because patched packages are forced inside them
  ([PRODUCTION_READINESS](PRODUCTION_READINESS.md#dependencies)).

## Roadmap

Open tasks are in [docs/ROADMAP.md](docs/ROADMAP.md). Next ideas:

- Accounts with a "my tournaments" dashboard.
- Ties made of several different matches, as in team tennis.
- Penalty shoot-out scores and live in-match scores.

## Project layout

- `src/engine/`: pure tournament logic (stages, draws, generators, propagation, standings, scheduler).
- `src/lib/`: code shared by client and server (schemas, sport defaults, ready-made formats, view helpers, CSV).
- `src/server/`: database access, services, pub/sub, API helpers.
- `src/app/`: Next.js pages and API routes. `src/components/`: UI.
- `prisma/`: SQLite schema and migrations, generated PostgreSQL schema and migrations, seed.
- `e2e/`: Playwright tests. `scripts/`: Postgres test runner, screenshots, demo GIF.
- `research/`: facts about real competitions, with sources.
- `docs/`: [first deployment](docs/FIRST_DEPLOYMENT.md), [release](docs/RELEASE.md) and [pilot](docs/PILOT.md), architecture, design, roadmap, deployment, code tour, interview and study notes.
