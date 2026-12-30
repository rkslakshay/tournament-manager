# Roadmap

Work top to bottom. Mark `[x]` only when the task's tests pass and it is committed.
Each phase ends with a **gate**: all checks green, `docs/PROGRESS.md` updated, README accurate.

## Phase 0: Setup

- [x] 0.1 Scaffold Next.js (TypeScript strict, App Router, Tailwind), ESLint, Prettier
- [x] 0.2 Add Vitest, coverage config, fast-check; add npm scripts from CLAUDE.md
- [x] 0.3 Prisma with SQLite; schema from ARCHITECTURE.md; initial migration
- [x] 0.4 GitHub Actions CI: lint, typecheck, test
- [x] 0.5 Create `PROGRESS.md` and `BLOCKERS.md`; write initial README
- **Gate 0**: CI-equivalent commands pass locally.

## Phase 1: Engine (pure, test-first)

- [x] 1.1 `types.ts`: Team, Match, Source, Fixture, StandingRow, configs
- [x] 1.2 Round-robin generator (circle method, byes, legs, home/away balance) + property tests
- [x] 1.3 Standings with points, diff, for/against + tests
- [x] 1.4 Tiebreaker chain incl. head-to-head mini-table (recursive) + tests with tricky 3-way ties
- [x] 1.5 Seeding function + tests
- [x] 1.6 Single-elimination generator with byes and optional third-place match + tests
- [x] 1.7 Propagation (resolve sources, report invalidated matches) + idempotence tests
- [x] 1.8 Group + knockout generator, group rank resolution + tests
- [x] 1.9 Scheduler (greedy, most-constrained-first, rest gaps, venue limits) + tests
- [x] 1.10 Double-elimination generator (losers routing, grand final, reset) + tests
- **Gate 1**: engine coverage >= 90%, all property tests pass.

## Phase 2: Persistence and services

- [x] 2.1 DB client, repositories, test DB helper
- [x] 2.2 `createTournament` (slug generation, admin token hashing) + integration tests
- [x] 2.3 Team management with lifecycle validation
- [x] 2.4 `startTournament` (generate + persist in one transaction)
- [x] 2.5 `recordResult` and `editResult` with propagation and invalidation policy
- [x] 2.6 `getPublicView` (derived standings, no secrets)
- [x] 2.7 Optimistic concurrency via match `version`
- **Gate 2**: service integration tests pass, state-transition tests cover illegal moves.

## Phase 3: API

- [x] 3.1 zod schemas and error format
- [x] 3.2 Routes from DESIGN.md; admin auth middleware
- [x] 3.3 Rate limiting on writes
- [x] 3.4 API tests (success and failure paths, auth)
- **Gate 3**: every route tested; no route lacks validation.

## Phase 4: UI

- [x] 4.1 Landing page and create wizard
- [x] 4.2 Admin: team management and seed reordering
- [x] 4.3 Admin: fixtures preview, start, result entry, edit with invalidation confirmation
- [x] 4.4 Public page: standings and fixtures tabs
- [x] 4.5 Bracket visualization component
- [x] 4.6 Mobile polish, dark mode, accessibility pass, OG metadata
- **Gate 4**: manual walkthrough scripted in Playwright passes.

## Phase 5: Real-time

- [x] 5.1 SSE hub and `/events` endpoint
- [x] 5.2 Public page subscribes, refetches on event, polling fallback
- [x] 5.3 Live match status and "Live" indicators
- **Gate 5**: e2e test shows a result entered in admin appears on public page without reload.

## Phase 6: Polish and ship

- [x] 6.1 Seed script with three demo tournaments
- [x] 6.2 Switch Prisma to PostgreSQL for production; document env vars
- [x] 6.3 Deployment config (Vercel + Neon) and deployment notes
- [x] 6.4 README: screenshots placeholders, architecture diagram (mermaid), feature list, how to run, design decisions, what I'd improve
- [x] 6.5 Add `docs/INTERVIEW_NOTES.md`: answers to the likely questions (byes, edited results, derived standings, scaling viewers) in plain language
- **Gate 6**: fresh clone can run with documented steps only.

## Stretch (only after Phase 6)

- [x] S.1 Swiss system pairing (done as task 7.7)
- [x] S.2 Redis pub/sub for multi-instance SSE (done as task 7.8)
- [x] S.3 CSV export of standings and fixtures (done as task 7.9)
- [ ] S.4 User accounts and "my tournaments"

## Phase 7: Verification, gaps, stretch, presentation, publishing

### 7A. Independent verification

- [x] 7.1 Clean-state run: install, lint, typecheck, unit tests, coverage, full Playwright suite; record real numbers
- [x] 7.2 Secrets and junk audit (gitignore, no tokens or personal data, no large or generated files)
- [x] 7.3 Skeptical engine review: edge cases (2/3/5/17/128 teams, duplicate seeds, all draws, 3- and 4-way cycles, deep double-elimination edits)

### 7B. Close known gaps

- [x] 7.4 Verify PostgreSQL for real (Docker, else embedded-postgres) and run integration tests against it
- [x] 7.5 Forfeit / walkover action (service, route, UI, schema, tests, DESIGN.md)
- [x] 7.6 Knockout draws via extra-time/penalties winner (decidedBy: REGULAR | EXTRA_TIME | PENALTIES)

### 7C. Stretch features

- [x] 7.7 Swiss system (pairing, no rematches, byes, Buchholz) with service, UI and demo
- [x] 7.8 Pub/sub adapter: in-memory and Redis (REDIS_URL), contract tests
- [x] 7.9 CSV export of standings and fixtures

### 7D. Presentation assets

- [x] 7.10 Playwright screenshots into docs/screenshots and README
- [x] 7.11 Demo GIF or frame sequence (if practical)
- [x] 7.12 README polish, accurate against the final code

### 7E. Deployment and publishing

- [x] 7.13 Check available tooling (git remote, gh, vercel, docker)
- [x] 7.14 Publish to GitHub (if gh is authenticated), after re-running the secrets audit
- [ ] 7.15 Deploy to Vercel (if authenticated and a Postgres URL is available). SKIPPED: Vercel CLI logged out and no Postgres URL; steps in NEEDS_YOU.md
- [x] 7.16 NEEDS_YOU.md with remaining manual steps

### 7F. Interview and resume preparation

- [x] 7.17 docs/CODE_TOUR.md
- [x] 7.18 docs/INTERVIEW_NOTES.md expanded to 25+ questions with honest limitations
- [x] 7.19 docs/RESUME.md
- [x] 7.20 docs/STUDY_GUIDE.md

## Phase 8: Ready for a real match day

- [x] 8.1 Deployment audit, blocker fixes, beginner guide, trial checklist
- [x] 8.2 Admin: list matches to play first, with court and time; messages stay in view
- [x] 8.3 Fix mistakes: clear a result, correct a team name after the start
- [x] 8.4 Players: show one team's fixtures
- [x] 8.5 "Your tournaments" on the home page (this device only); friendly error page
- [x] 8.6 Fix: draws in Swiss matches could not be entered on the admin page
- [x] 8.11 Visual inspection package, accessibility checks, forget a tournament on a shared computer
- [x] 8.12 "Replace admin link": a new code that stops every old one
- [x] 8.13 Rename to Podium; logo, typeface, palette
- [x] 8.14 Research catalogue: 30 verified against official sources, 559 machine-read and not verified
- [x] 8.15 Multi-stage engine, sport profiles, match rules
- [x] 8.16 Tournament designer and format changes before the start
- [x] 8.17 Landing page and redesigned admin and public pages
- [x] 8.18 Bring ARCHITECTURE, DESIGN, README, INSPECTION and TECHSTACK text up to date with custom formats
- [ ] 8.7 Deploy (needs the owner's accounts and approval to push)
- [ ] 8.8 Run REAL_TOURNAMENT_TEST.md with real people on the live site
- [x] 8.9 Withdraw a team: forfeit all its remaining matches at once
- [x] 8.19 Engine audit: random designs played to the end, real competitions, every sport with a restart
- [x] 8.20 Designer in plain words; visual review of every page
- [x] 8.21 Refuse oversized requests; review of dependency advisories
- [x] 8.22 Next research batch (18 more competitions verified)
- [ ] 8.23 Upgrade vitest, zod 4, Prisma 7 and Next 16, one at a time
- [ ] 8.10 Court and time for later Swiss rounds (they are paired after scheduling)

## Phase 9: Release quality

- [x] 9.1 Net run rate, bonus points and deductions
- [x] 9.2 Divisions, tables across groups, more Swiss endings
- [x] 9.3 Withdrawals that leave results out; history of changes and their effects
- [x] 9.4 Phone layouts for organizers, players and the designer
- [x] 9.5 Security headers and production review
- [x] 9.6 New pictures; final verification
- [x] 9.7 Next research batch (`research/queue.json`)

## Phase 10: Official logo and real competitions

- [x] 10.1 The official logo on every page, icon and link preview
- [x] 10.2 Rule sources with dates; what only unofficial pages say
- [x] 10.3 53 real competitions as formats, with gaps and differences
- [x] 10.4 Library, competition pages, import, changes, own templates
- [x] 10.5 Browser tests, pictures, documents
- [ ] 10.6 Confirm the 31 partly verified formats with official sources
- [x] 10.7 Tables in which some teams meet twice and others once (Phase 11)

## Phase 11: Accuracy, audit and first trial

- [x] 11.1 Audit of all 53 formats against their sources and the engine
- [x] 11.2 Some opponents once more: real match counts for the IPL, The Hundred, BBL, PSL, A-League, PKL
- [x] 11.3 Evidence and fidelity labels; edition shown everywhere
- [x] 11.4 Beginner walkthrough fixes: changes before the start, saving a finished format as a template
- [x] 11.5 Phone and keyboard audit; focus on tab panels
- [x] 11.6 Logo audit; security review ([SECURITY.md](SECURITY.md))
- [ ] 11.7 Several editions per competition, once a second edition is verified

## Phase 13: Free deployment

- [x] 13.1 Compare free hosting on the providers' own pages; choose
- [x] 13.2 Rehearse Vercel and Neon locally: packaged files, pooler, Node 24
- [ ] 13.3 Deploy, after the owner's approval ([DEPLOYMENT.md](DEPLOYMENT.md))

## Phase 14: Premium redesign

- [x] 14.1 Audit of routes, components, theme, motion, phones and accessibility
- [x] 14.2 Navy and gold design system; light and dark with a choice that stays
- [x] 14.3 Shared components, header with a phone menu, landing page
- [x] 14.4 Organizer dashboard; creation with preview and draft; admin page
- [x] 14.5 Public pages: tables, fixtures, brackets with zoom, champion's podium
- [x] 14.6 Motion, phones from 320 px, accessibility, tests, pictures
- [x] 14.8 Independent visual review of every page, fixes and new pictures
- [x] 14.9 Motion audit, motion system and upgrade, checked on recordings
- [ ] 14.7 Try it with a real screen reader and on real phones

## Phase 15: Safe under load, and private

- [x] 15.1 Fast scheduling, one match limit, refused broken text
- [x] 15.2 Changes to one tournament, one after the other
- [x] 15.3 Limits across servers, one kept public view, removing a tournament, privacy page
- [x] 15.5 One tried runbook for migrations, backups and recovery
- [x] 15.6 Content-Security-Policy, a log without names, checks before a release
- [x] 15.7 Known vulnerabilities in packages: Vitest 4, zod 4, patched packages inside Next.js and Prisma
- [x] 15.13 Replaced admin links end changes already on their way; the organizer page shows what is really saved
- [x] 15.12 Browser tests kept away from the computer's clipboard; no older score after a newer one
- [x] 15.11 Finished branches joined and tested together; no change missed while a page connects
- [x] 15.10 Keep what is typed before the page has loaded; arrow keys for "Live now" in WebKit on narrow screens
- [ ] 15.9 Next.js 16, then Prisma 7, each on its own ([why not yet](../PRODUCTION_READINESS.md))
- [ ] 15.8 Protect `main` on GitHub (owner, [steps](DEPLOYMENT.md#before-every-release))
- [ ] 15.4 A private contact address, and a check of the privacy page (owner, see [BLOCKERS.md](../BLOCKERS.md))

## Phase 16: Ready for invited clubs

Why these, and what comes after: [COMMERCIAL.md](COMMERCIAL.md).

- [x] 16.1 Helpers with links of their own, as scorekeeper or co-organizer; the history names them
- [x] 16.2 Teams sign up on the public page; the organizer accepts or declines
- [x] 16.3 Backup file, restore, and a next edition with the same teams
- [x] 16.4 For the operator: invite code, contact, health address, check of the settings, takedown script
- [x] 16.8 Ways back in after losing the admin link: mail it to yourself, or a new one from the operator
- [x] 16.9 The production build and every workflow on a PostgreSQL of its own; changed backups refused
- [x] 16.10 A first deployment rehearsed with failures; release and pilot documents ([RELEASE.md](RELEASE.md), [PILOT.md](PILOT.md))
- [x] 16.11 Nothing goes live by a merge; a forgotten invite code is noticed
- [x] 16.12 The first private deployment as one session; the gate tested before there are secrets ([FIRST_DEPLOYMENT.md](FIRST_DEPLOYMENT.md))
- [ ] 16.5 First deployment, a restore tried there, and a trial with three to five clubs (owner)
- [ ] 16.6 Recovery of a lost admin link by email (needs an email service, owner)
- [ ] 16.7 An alarm, and automatic backups to another place, once deployed
