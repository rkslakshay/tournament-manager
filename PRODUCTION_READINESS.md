# Production readiness

Audit date: 2026-12-20. **Status: ready for a small, non-commercial trial. Not deployed yet.**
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
read from the providers' own pages on 2026-12-20 and can change.

| Service      | Free limit that matters                                              | When you pass it                                                          |
| ------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Vercel Hobby | 4 CPU-hours, 360 GB-hours memory, 1M function calls, 100 GB transfer | Site can be **paused**; wait up to 30 days, then **resume it by hand**    |
| Neon Free    | 100 compute-hours a month, 1 GB storage, 5 GB transfer per project   | Database **suspended** until next month (storage: writes fail). Data kept |
| Upstash Free | 500,000 commands a month (optional service, not needed)              | Not stated for the free plan. **Do not add a card: it starts billing**    |

Sources: [Vercel Hobby](https://vercel.com/docs/plans/hobby),
[Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines),
[Vercel terms](https://vercel.com/legal/terms),
[Neon plans](https://neon.com/docs/introduction/plans),
[Upstash pricing](https://upstash.com/pricing/redis).

**Risks to know**

- **Non-commercial only.** Vercel's terms limit Hobby to "personal or non-commercial use" and allow
  removal without notice. The pages read do not say how entry fees, sponsors or ads are treated, so
  ask Vercel before using it for an event that takes money.
- **Forgotten open tabs are the main way to run out.** An open tournament page keeps a connection
  and re-syncs every 30 seconds, so neither service can sleep. Estimates, assuming 2 GB per Vercel
  function and Neon's smallest size (0.25): one tab left open non-stop uses the Vercel memory
  allowance in about 7 days and the Neon allowance in about 16. Close all tabs after an event.
- **Billing starts only if you choose it:** upgrading a plan, adding a card, or starting a Pro
  trial. Neither provider's pages state outright that Hobby/Free can never be billed; both describe
  pausing instead. Check both usage pages the day after the trial.

## Safety review

| Area             | What is in place                                                                           | What is missing                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Admin access     | 256-bit random token; only its SHA-256 hash stored; constant-time check; sent in a header  | One shared link per tournament, no accounts or expiry. The link is in the address on first open, so it can appear in your Vercel logs |
| Lost/leaked link | Owner can replace it with one database command (tested)                                    | No button for it in the app                                                                                                           |
| Wrong edits      | Transactions, version checks for simultaneous edits, confirmation before resetting results | No undo or history of who changed what; a saved result can be corrected but not cleared                                               |
| Backups          | Dump and restore tested; Neon keeps 6 hours of history                                     | **Nothing automatic beyond 6 hours.** Take one before each event                                                                      |
| Migrations       | Applied in order; tested on PostgreSQL 17; result matches the schema exactly               | No automatic rollback of database changes                                                                                             |
| Rate limiting    | 10 new tournaments/hour and 120 admin actions/minute per network address                   | Counted per server instance, so looser on Vercel. Public pages are not limited. Shared venue Wi-Fi counts as one address              |
| Open creation    | All input validated and size-limited                                                       | Anyone who finds the site can create tournaments and use your allowance                                                               |
| Errors           | API failures give a generic message, no internals (tested with the database stopped)       | If the database is down, pages show the framework's plain error screen; no alerts are sent                                            |
| Uptime           | Vercel Instant Rollback to the previous version                                            | No guarantee on free plans. First visit after a quiet spell is slower while Neon wakes                                                |

### Dependencies

`npm audit --omit=dev` still lists 7 advisories (6 high, 1 moderate). Each fix needs a major
upgrade, so they were not forced in here:

- `deepmerge-ts`, `effect` (Prisma command-line tool) and `postcss` (inside Next.js): used while
  building from this repository's own files, not on visitors' input.
- `zod` 3: memory use on oversized lists. It does process visitors' requests. The worst case is a
  crashed or slow request, not data exposure. Plan an upgrade to zod 4 after the trial.

## Not built

Team self-registration, renaming or removing a team after the start, undoing the start, clearing
a result, and deleting a tournament. Workarounds are in
[REAL_TOURNAMENT_TEST.md](REAL_TOURNAMENT_TEST.md).

## What was checked

On this computer, with a real PostgreSQL 17 and the exact build command Vercel will run:

- Unit and integration tests: 306 passed. Engine coverage 99.9% lines, 96.3% branches.
- Server tests on PostgreSQL: 125 passed.
- Browser tests: 12 passed (6 scenarios, desktop and mobile), against a server set to UTC.
- The 5 scenarios that existed before this audit also passed, desktop and mobile, on the
  PostgreSQL production build.
- Demo loading at 200 ms per round trip: crashed before the fix, completes after (4 minutes).
- Backup restored into an empty database: match data identical.
- Admin link replacement: old link refused, new link accepted.

Not checked: anything on live Vercel or Neon, a live Redis, many simultaneous viewers, and real
phones (mobile tests use an emulated Pixel 7).
