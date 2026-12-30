# Production readiness

**What is ready for the first release and what is not: [docs/RELEASE.md](docs/RELEASE.md).** Audit date: 2026-12-20, limits and deployment checks repeated on 2026-12-22, limits and privacy updated on 2026-12-24, packages on 2026-12-26. **Status: meant for a small, non-commercial trial, tested on one computer only. Not deployed yet.**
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

- **Non-commercial only.** What a commercial start would need: [docs/COMMERCIAL.md](docs/COMMERCIAL.md). Vercel's terms limit Hobby to "personal or non-commercial use" and allow
  removal without notice. The pages do not say how entry fees, sponsors or ads are treated
  ([what somebody of Vercel said in their forum](docs/COMMERCIAL.md#3-hosting-at-0)), so ask Vercel before using it for an event that takes money.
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

| Area               | What is in place                                                                                                                                                                                           | What is missing                                                                                                                                                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin access       | 256-bit random token; only its SHA-256 hash stored; constant-time check; sent in a header. The link keeps it after `#`, which browsers never send, so it is not in server logs                             | No accounts or expiry; helpers have links of their own. The code is kept in the browser's storage, readable by any script on the page, so never add third-party scripts. Very old `?token=` links do reach the logs: replace them |
| Lost/leaked link   | **Replace admin link** in the app (tested); a script for whoever runs the site if the owner lost it                                                                                                        | A stranger holding the link could replace it first                                                                                                                                                                                |
| Wrong edits        | Transactions, version checks for simultaneous edits, confirmation before resetting results, and a history of results, withdrawals and point changes with their effects                                     | The history names helpers; everybody with the owner's link is the same owner                                                                                                                                                      |
| Backups            | Dump and restore tested with PostgreSQL 18 tools, identical afterwards; Neon keeps 6 hours of history                                                                                                      | **Nothing automatic beyond 6 hours.** Take one before each event, and keep a [second copy on another drive](docs/DEPLOYMENT.md#where-to-keep-them)                                                                                |
| Migrations         | Applied in order. The latest was run on a PostgreSQL 17 already holding 12 tournaments and 211 matches: nothing changed, and the result matches the schema exactly                                         | No automatic way back. A push to `main` migrates the live database: follow [Migrations](docs/DEPLOYMENT.md#migrations) first                                                                                                      |
| Rate limiting      | 10 new tournaments/hour and 120 wrong codes/minute per network address, 120 changes/minute per tournament, counted together by all servers. Claimed addresses are ignored                                  | Reads and live connections are counted per server, and HTML pages not at all: use the firewall of the host. Shared venue Wi-Fi counts as one address. On your own server, set up a proxy and `TRUSTED_PROXIES`                    |
| Public pages       | Read-only, without codes, hashes or the history. Anyone with the address can read names and results. Search engines are asked to stay away; a privacy page explains it; organizers can remove a tournament | Nothing hides a tournament. Do not put personal details in team names. **Your contact (`OPERATOR_CONTACT`) and a legal check of the privacy page: needs you**                                                                     |
| Browser protection | A [Content-Security-Policy](docs/SECURITY.md#content-security-policy), strict on pages that show what people typed; headers against content guessing and frames; React escapes all text                    | Inline scripts stay possible on pages made at build time, and until the next full load for who came from one                                                                                                                      |
| Open creation      | All input validated; 100 KB per request                                                                                                                                                                    | Without `CREATE_CODE`, anyone who finds the site can create tournaments and use your allowance                                                                                                                                    |
| Errors             | API failures give a generic message, no internals (tested with the database stopped)                                                                                                                       | If the database is down, pages show a plain "could not load" message with a retry button; no alerts are sent: [watch the log](docs/DEPLOYMENT.md#watching-the-site) during an event                                               |
| Uptime             | Vercel Instant Rollback to the previous version                                                                                                                                                            | No guarantee on free plans. First visit after a quiet spell is slower while Neon wakes                                                                                                                                            |

### Dependencies

`npm audit` on 2026-12-26 finds nothing; on the morning of 2026-12-25 it listed 14 packages (2 critical, 6 high, 6 moderate).
That says that no **known** problem is left in the packages npm can see, not that there is none.

| Package                                    | Was in                                      | Severity           | Now                                               |
| ------------------------------------------ | ------------------------------------------- | ------------------ | ------------------------------------------------- |
| `zod` 3.25.76                              | Every request, and the create form          | High (memory)      | 4.6.7. The limits on size and lists stay          |
| `vitest` 3.2.7 with `tinypool`, `glob` ... | Tests                                       | Critical, moderate | 4.1.12, which no longer needs them                |
| `postcss` 8.4.31 inside `next`             | Building the site                           | High, moderate     | 8.5.35 through `overrides`; `next` stays 15.5.31  |
| `effect` 3.21.0 inside `prisma`            | Prisma's command line: build and migrations | High               | 3.22.6 through `overrides`; `prisma` stays 6.19.3 |
| `deepmerge-ts` 7.1.5 inside `prisma`       | The same                                    | High               | 8.0.2 through `overrides`, as in Prisma 7.10.1    |

Only `zod` was ever part of the running site. A production build was searched for the others: none is in it.

**What `overrides` in `package.json` means:** npm installs a newer inner package than its owner asked for. Remove
an entry when the owner asks for a safe version itself. `next` also carries ready-made copies of some build tools
in its own files, which no audit sees; they too run only while building.

**Later, each as a project of its own:**

| Upgrade                                          | Why not now                                                                                                                                                                                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next` 16 (16.5.3 checked)                       | Version 15 still gets security fixes and has no open advisory. 16 builds with Turbopack, renames `middleware` to `proxy`, and brings another React, so policy, nonces and caching need testing again. Plan it before 15 loses support |
| `prisma` and `@prisma/client` 7 (7.10.1 checked) | It still brings a vulnerable `effect`. It needs a driver adapter for each database (two new packages), other connection pools, and `directUrl` in a new file: the whole [runbook](docs/DEPLOYMENT.md#migrations) again                |
| `prisma` 8                                       | **Do not install it,** although `npm audit fix --force` offers it: it is another command-line tool, for PostgreSQL, and there is no `@prisma/client` 8                                                                                |

## Not built

Accounts, recovery of a lost admin link without a person, payments, undoing the start, and times for Swiss rounds after the first. Workarounds are in
[REAL_TOURNAMENT_TEST.md](REAL_TOURNAMENT_TEST.md).

## What was checked

On 2026-12-20. Newer results are in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

On this computer, with a real PostgreSQL 17 and the exact build command Vercel will run:

- Unit and integration tests: 576 passed. Engine coverage 99.9% lines, 96.9% branches.
- Server tests on PostgreSQL: 212 passed.
- Browser tests: 45 passed (22 on desktop, 23 on mobile) on SQLite with a server set to UTC. An earlier
  version also passed its 16 on the PostgreSQL production build.
- Demo loading at 200 ms per round trip: crashed before the fix, completes after (4 minutes).
- Backup restored into an empty database: match data identical.
- Admin link replacement: old link refused, new link accepted.

Not checked: anything on live Vercel or Neon, a live Redis, many simultaneous viewers, and real
phones (mobile tests use an emulated Pixel 7).
