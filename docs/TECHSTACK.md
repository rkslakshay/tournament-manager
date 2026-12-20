# Tech Stack

## Summary

| Layer      | Choice                                   | Why                                                                   |
| ---------- | ---------------------------------------- | --------------------------------------------------------------------- |
| Language   | TypeScript (strict)                      | One language across engine, API, UI; strong types model brackets well |
| Framework  | Next.js 15 (App Router), React 19        | Frontend and API routes in one deployable; easy public pages with SSR |
| UI         | Tailwind CSS v4, hand-written components | No component library to load or upgrade                               |
| Typeface   | Archivo (`next/font`, self-hosted)       | One free variable font for text and wide headings                     |
| ORM        | Prisma 6                                 | Typed queries, painless migrations                                    |
| Database   | SQLite (dev) / PostgreSQL (prod)         | Zero-setup locally, robust in production (Neon free tier)             |
| Validation | zod 3                                    | Runtime validation shared between client and server                   |
| Testing    | Vitest, fast-check, Playwright, axe-core | Engine invariants, real browsers, accessibility                       |
| Real-time  | Server-Sent Events, optional Redis       | One-way updates are all we need; simpler than WebSockets              |
| Deploy     | Vercel (app) + Neon (Postgres)           | Free tiers; prepared, not deployed yet                                |
| CI         | GitHub Actions                           | Runs lint, typecheck, tests on every push                             |

## Key decisions and tradeoffs

**No user accounts.** Organizers get a secret _admin link_ (`/t/{slug}/admin#token=...`). The part after
`#` is never sent to a server by browsers, and only a hash is stored. The link can be replaced. Tradeoff:
"Your tournaments" is remembered per device.

**SSE over WebSockets.** Viewers only receive updates; they never send. SSE works over plain HTTP and reconnects automatically. Tradeoff: on serverless platforms long-lived connections have limits, so the client falls back to polling every 10s if SSE fails.

**Engine separated from framework.** `src/engine/` has zero imports from Next.js or Prisma. It knows nothing about sports either: their usual rules live in `src/lib/sports.ts` and only fill in the form.

**JSON columns for config.** Formats, rules and custom stages live in a validated JSON `config` field to avoid a table per format.

**One engine, not one program per competition.** Ready-made formats and real competitions are data for the stage engine.

## Dependencies policy

Prefer few, well-known dependencies. Any new dependency needs a one-line justification in `docs/PROGRESS.md`.

## Folder structure

```
tournament-manager/
├── docs/                 # guides, screenshots, inspection pictures
├── prisma/               # SQLite schema, migrations and seed; postgres/ is generated
├── research/             # facts about real competitions, with sources
├── scripts/              # PostgreSQL test runner, screenshots, demo GIF
├── e2e/                  # Playwright
└── src/
    ├── engine/           # PURE logic, no I/O
    │   ├── design.ts, design-play.ts      # tournaments made of stages
    │   ├── draw.ts, tie.ts, match.ts      # draws, best-of and two legs, results
    │   ├── round-robin.ts, single-elimination.ts, double-elimination.ts,
    │   │   group-knockout.ts, swiss.ts    # generators
    │   ├── standings.ts, tiebreakers.ts, propagation.ts, seeding.ts, scheduler.ts
    │   └── __tests__/
    ├── server/           # database, services, events, API helpers
    ├── app/              # pages and API routes
    ├── components/       # ui/, admin/, public/, format/ (the designer)
    └── lib/              # shared by client and server: schemas, sports, templates, views
```
