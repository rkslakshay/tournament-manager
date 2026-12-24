# Production readiness

Audit date: 2026-12-20, limits and deployment checks repeated on 2026-12-22. **Status: ready for a small, non-commercial trial. Not deployed yet.**
Nothing here has been verified on a live Vercel or Neon account.

## Blockers

| Blocker                                        | State                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Large writes aborted on a remote database      | **Fixed.** Prisma's 5 s limit broke demo loading at 200 ms per round trip; limit is now 60 s |
| Website and database could be continents apart | **Fixed.** Functions pinned to Singapore; the guide puts Neon there too                      |
| Guide put the live database in Preview builds  | **Fixed.** Production only, so a test branch cannot migrate live data                        |
| Next.js security advisories                    | **Patched** to 15.5.31 (see "Dependencies" for what is left)                                 |
| Neon and Vercel accounts                       | **Needs you:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                                      |

Also fixed: live match times were sent in the server's time zone before correcting themselves, and
`.gitignore` now covers every `.env*` file except the example.

## Can it stay at $0?

Yes for a small trial, if you stay on both free plans and add no payment card. Limits below were
read from the providers' own pages on 2026-12-22 (Upstash: 2026-12-20) and can change. Neon states that its Free plan is not
a trial and needs no card; Vercel describes Hobby as free, without
a billing cycle, but its pages do not say in so many words that no card is asked for.

| Service      | Free limit that matters                                              | When you pass it                                                                                          |
| ------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Vercel Hobby | 4 CPU-hours, 360 GB-hours memory, 1M function calls, 100 GB transfer | Site can be **paused**, usually for 30 days, and does **not** come back by itself: contact Vercel support |
| Neon Free    | 100 compute-hours a month, 1 GB storage, 5 GB transfer per project   | Database **suspended** until next month (storage: writes fail). Data kept                                 |
| Upstash Free | 500,000 commands a month (optional service, not needed)              | Not stated for the free plan. **Do not add a card: it starts billing**                                    |

Sources: [Vercel Hobby](https://vercel.com/docs/plans/hobby),
[Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines),
[Vercel terms](https://vercel.com/legal/terms),
[Neon plans](https://neon.com/docs/introduction/plans),
[Upstash pricing](https://upstash.com/pricing/redis).

**Risks to know**

- **Non-commercial only.** Vercel's terms limit Hobby to "personal or non-commercial use" and allow
  removal without notice. The pages read do not say how entry fees, sponsors or ads are treated, so
  ask Vercel before using it for an event that takes money.
- **How much use fits in a month.** A visible tournament page keeps a connection and re-syncs every
  30 seconds. Hidden tabs disconnect (Phase 13), so only pages somebody looks at count. Estimates, not
  measured on the real services:
  - **about 180 hours a month** in which at least one person watches (360 GB-hours at 2 GB per
    Vercel function), however many watch, as long as one copy of the function serves them;
  - **about 1,600 viewer-hours a month**, for example 100 people for 16 hours (5 GB from Neon at 23 KB per
    refresh, measured on the 16-player demo).
  - A screen left on all day still counts: close it after the event.
- **Billing starts only if you choose it:** upgrading a plan, adding a card, or starting a Pro
  trial. Neither provider's pages state outright that Hobby/Free can never be billed; both describe
  pausing instead. Check both usage pages the day after the trial.

## Safety review

| Area               | What is in place                                                                                                                                                               | What is missing                                                                                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin access       | 256-bit random token; only its SHA-256 hash stored; constant-time check; sent in a header. The link keeps it after `#`, which browsers never send, so it is not in server logs | One shared link per tournament, no accounts or expiry. The code is kept in the browser's storage, readable by any script on the page, so never add third-party scripts. Very old `?token=` links do reach the logs: replace them                                                                               |
| Lost/leaked link   | **Replace admin link** in the app (tested); a database command if even the owner lost it                                                                                       | A stranger holding the link could replace it first                                                                                                                                                                                                                                                             |
| Wrong edits        | Transactions, version checks for simultaneous edits, confirmation before resetting results, and a history of results, withdrawals and point changes with their effects         | The history cannot say **who**: there are no accounts                                                                                                                                                                                                                                                          |
| Backups            | Dump and restore tested with PostgreSQL 18 tools, identical afterwards; Neon keeps 6 hours of history                                                                          | **Nothing automatic beyond 6 hours.** Take one before each event                                                                                                                                                                                                                                               |
| Migrations         | Applied in order. The latest was run on a PostgreSQL 17 already holding 12 tournaments and 211 matches: nothing changed, and the result matches the schema exactly             | No automatic way back: take a backup before a release that has one                                                                                                                                                                                                                                             |
| Rate limiting      | 10 new tournaments/hour and 120 admin actions/minute per network address; wrong codes count too                                                                                | Counted per server instance, so looser on Vercel. Public pages and live connections are not limited, so somebody could use up the free allowance on purpose. Shared venue Wi-Fi counts as one address. On your own server, put a proxy in front that sets `x-forwarded-for` itself, or the limit can be dodged |
| Public pages       | Read-only, without codes, hashes or the history. Anyone with the address can read names and results                                                                            | Nothing hides a tournament. Do not put personal details in team names                                                                                                                                                                                                                                          |
| Browser protection | Headers against content guessing and, on admin pages, against being shown inside another site; React escapes all text                                                          | No full Content-Security-Policy for scripts                                                                                                                                                                                                                                                                    |
| Open creation      | All input validated; 100 KB per request                                                                                                                                        | Anyone who finds the site can create tournaments and use your allowance                                                                                                                                                                                                                                        |
| Errors             | API failures give a generic message, no internals (tested with the database stopped)                                                                                           | If the database is down, pages show a plain "could not load" message with a retry button; no alerts are sent                                                                                                                                                                                                   |
| Uptime             | Vercel Instant Rollback to the previous version                                                                                                                                | No guarantee on free plans. First visit after a quiet spell is slower while Neon wakes                                                                                                                                                                                                                         |

### Dependencies

`npm audit` lists 14 packages (2 critical, 6 high, 6 moderate); 7 of them are in what the site
itself installs. Every fix needs a major upgrade. Reviewed on 2026-12-20 against how each package is used here:

| Package                                                                                          | Where it runs                               | Can a visitor reach it?                                                                              | Action                                                                                                     |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `zod` 3 (high, memory use on long lists)                                                         | Every request                               | **Yes, it was real** (found in Phase 8): one 2 MB request used 814 MB                                | **Done:** requests over 100 KB, or with more than 1,000 list items, are refused first. Move to zod 4 later |
| `next` through its own `postcss` (high)                                                          | Building the site                           | No. It reads only this project's CSS                                                                 | None now. Next 16 when convenient                                                                          |
| `prisma`, `@prisma/config`, `deepmerge-ts`, `effect` (high)                                      | Prisma's command line: build and migrations | No. They read only this project's configuration                                                      | None now. Prisma 7 when convenient                                                                         |
| `vitest`, `tinypool` (critical), `@vitest/mocker`, coverage, `glob`, `minimatch`, `test-exclude` | Tests, on your computer and in CI           | No, never part of the site. Do not run Vitest's browser mode or its UI on a network you do not trust | First upgrade to do, as it cannot affect the site                                                          |

Checked again on 2026-12-21, advisory by advisory, with the same totals. The size limit alone had not been enough
for `zod`; the item limit was added then ([SECURITY.md](docs/SECURITY.md)). As in Phase 9, no fix exists inside the versions in use, so nothing was
upgraded just to lower the count. None blocks a deployment.

## Not built

Team self-registration, undoing the start, deleting a tournament,
and times for Swiss rounds after the first. Workarounds are in
[REAL_TOURNAMENT_TEST.md](REAL_TOURNAMENT_TEST.md).

## What was checked

On 2026-12-20, on this computer (newer runs are in the [test report](docs/TEST_REPORT.md)), with a real PostgreSQL 17 and the exact build command Vercel will run:

- Unit and integration tests: 576 passed. Engine coverage 99.9% lines, 96.9% branches.
- Server tests on PostgreSQL: 212 passed.
- Browser tests: 45 passed (22 on desktop, 23 on mobile) on SQLite with a server set to UTC. An earlier
  version also passed its 16 on the PostgreSQL production build.
- Demo loading at 200 ms per round trip: crashed before the fix, completes after (4 minutes).
- Backup restored into an empty database: match data identical.
- Admin link replacement: old link refused, new link accepted.

Not checked: anything on live Vercel or Neon, a live Redis, many simultaneous viewers, and real
phones (mobile tests use an emulated Pixel 7).
