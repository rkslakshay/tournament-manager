# The first release

Written on 2026-12-30 for `main` at `837bc03`, the merge of [pull request 3](https://github.com/rkslakshay/tournament-manager/pull/3). **Merged, not online.**
**To put it online, follow [FIRST_DEPLOYMENT.md](FIRST_DEPLOYMENT.md).** Three kinds of statement: _tried_ (here, on one computer),
_read_ (on the page of a provider), _open_ (nobody knows yet).

## Ready or not

| Part                                                         | Status                     | Why                                                                                                                                                                                            |
| ------------------------------------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code, tests, production build                                | **READY**                  | _Tried:_ all suites and three browser engines on the merged files                                                                                                                              |
| Database: first set-up, migration, backup, restore, recovery | **READY WITH LIMITATIONS** | _Tried_ on PostgreSQL 17 and 18 on one computer, not on Neon                                                                                                                                   |
| Hosting at ₹0 for a non-commercial pilot                     | **READY WITH LIMITATIONS** | _Read:_ Vercel Hobby and Neon Free fit. Monthly limits, no promise to stay up, may be removed without notice                                                                                   |
| Nothing goes live by accident                                | **READY WITH LIMITATIONS** | Pushes deploy nothing ([a release](DEPLOYMENT.md#a-release)). _Read_ in Vercel's pages, not tried there; two open reports of the setting being ignored. Tested first, before there are secrets |
| GitHub's own checks                                          | **READY**                  | All four green on `837bc03`. Look at the newest commit before each release                                                                                                                     |
| Live site: HTTPS, speed, live updates, Neon falling asleep   | **NOT VERIFIED**           | Needs your accounts                                                                                                                                                                            |
| Real iPhone and Android, real screen reader                  | **NOT VERIFIED**           | Needs a live site and people                                                                                                                                                                   |
| Privacy page: who runs the site                              | **BLOCKED**                | Needs your name and an address                                                                                                                                                                 |
| Pilot plan                                                   | **READY**                  | [PILOT.md](PILOT.md)                                                                                                                                                                           |
| Business use                                                 | **BLOCKED**                | The free host forbids it ([comparison](COMMERCIAL.md#3-hosting-at-0))                                                                                                                          |

## What was tried

Details, with every run that failed: [TEST_REPORT.md](TEST_REPORT.md).

| Check                                           | On                            | Result                                      |
| ----------------------------------------------- | ----------------------------- | ------------------------------------------- |
| Unit and integration                            | `23814b9`, here and on GitHub | 940 passed, 4 skipped                       |
| The same services on PostgreSQL 17              | `23814b9`, here and on GitHub | 413 passed                                  |
| Chromium, desktop and phone size                | `23814b9`, on GitHub          | 175 passed, 3 skipped                       |
| Firefox / WebKit, desktop                       | `005d402`                     | 88 passed, 1 skipped / 88 passed, 1 skipped |
| WebKit at iPhone size, seven files              | `005d402`                     | 32 passed                                   |
| Types, lint, SQLite migrations                  | `23814b9`                     | Clean                                       |
| Hosting build and every workflow, PostgreSQL 17 | `23814b9`                     | 17 of 17                                    |
| First deployment and its faults, PostgreSQL 18  | `23814b9`                     | 18 of 18                                    |

`005d402` and `23814b9` hold the same files. After them came the two safeguards of 30 December (no automatic deployment, a check for the invite code) and documents. With them, on `837bc03`: 941 unit, 414 PostgreSQL and 175 browser tests passed on GitHub; first deployment with faults, and hosting build with workflows, 18 of 18 each, here.

## Security, as far as a small pilot needs it

Reviewed by its author and tests only ([SECURITY.md](SECURITY.md)). That is not an outside review.

- **Nothing critical is known.**
- **Risks to handle in the pilot:** an admin link that is passed on or lost ([what to do](PILOT.md#if-something-happens)); an invite code that goes round;
  free limits used up on a busy day; backups that nobody makes; no alarm.
- **Before a business:** an outside review, accounts, an alarm, automatic backups, terms and privacy checked by a professional.

## Gate 1: put it online

In this order. Steps marked **you** need your account or decision; the others can be prepared for you.

1. [ ] **You:** decide the name and address for the privacy page, and that the pilot is free of money.
2. [x] Pull requests 2 and 3 are merged and `main` is green.
3. [ ] [Part A](FIRST_DEPLOYMENT.md#part-a-connect-with-nothing-to-lose): Vercel connected **without secrets**, locked, and a merge proved harmless.
4. [ ] [Part B](FIRST_DEPLOYMENT.md#part-b-database-and-first-release): Neon, six settings, the first release.
5. [ ] [Part C](FIRST_DEPLOYMENT.md#part-c-check-it-while-it-is-locked): checked while only you can open it, with a backup restored.

**The first deployment has no old data:** Neon starts empty, so there is nothing to migrate and nothing to lose. Your `prisma/dev.db` is not
involved. It needs a [migration of its own](DEPLOYMENT.md#sqlite-migrate-a-copy-then-swap) before you can use it with this code.

### Settings

| Name                                | Needed                | Where it comes from                                                                            |
| ----------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                      | yes, secret           | Neon, pooled, with the [ending from the guide](DEPLOYMENT.md#step-3-create-the-website-vercel) |
| `DIRECT_URL`                        | yes, secret           | Neon, direct                                                                                   |
| `CREATE_CODE`                       | for the pilot, secret | You make it up                                                                                 |
| `OPERATOR_NAME`, `OPERATOR_CONTACT` | for the pilot, public | You decide                                                                                     |
| `NEXT_PUBLIC_SITE_URL`              | yes, public           | Vercel → Settings → Domains                                                                    |
| all others                          | no                    | [Defaults](DEPLOYMENT.md#environment-variables)                                                |

### If it goes wrong

| Where                                 | What to do                                                                                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| A check on GitHub is red              | Do not merge and do not release                                                                                                          |
| The first build fails                 | Nothing is online. [Table of messages](DEPLOYMENT.md#if-something-goes-wrong), then Redeploy                                             |
| The migration fails or is interrupted | [Recovery](DEPLOYMENT.md#postgresql-the-migration-failed). While the database is still empty: delete the Neon project and make a new one |
| A later version is broken             | [Instant Rollback](DEPLOYMENT.md#going-back-to-an-earlier-version), one version back. It does not bring back data                        |
| Data is damaged                       | [Restore](DEPLOYMENT.md#postgresql-restore-a-backup) into a new database and point the site at it (_tried_)                              |
| It has to go offline at once          | Vercel → **Settings → General → Pause Project**                                                                                          |

## Gate 2: invite the first club

- [ ] Gate 1 is done, and `check:live` was `ok` on two different days.
- [ ] The site is [open](FIRST_DEPLOYMENT.md#part-d-open-it-for-a-rehearsal-with-people), and [REAL_TOURNAMENT_TEST.md](../REAL_TOURNAMENT_TEST.md) was gone through on it with a real iPhone and a real Android phone. Every **(must)** passes.
- [ ] The privacy page shows your name and address, and you answer mails that arrive there.
- [ ] **You** chose the first club.
