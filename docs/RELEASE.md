# The first release

Written on 2026-12-30 for `feature/pilot-foundation`. **In [pull request 2](https://github.com/rkslakshay/tournament-manager/pull/2); not merged, not online.** Three kinds of statement: _tried_ (here, on one computer),
_read_ (on the page of a provider), _open_ (nobody knows yet).

## Ready or not

| Part                                                         | Status                     | Why                                                                                                                                          |
| ------------------------------------------------------------ | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Code, tests, production build                                | **READY**                  | _Tried:_ all suites and three browser engines, here and partly on GitHub. One small change came after the runs in Firefox and WebKit (below) |
| Database: first set-up, migration, backup, restore, recovery | **READY WITH LIMITATIONS** | _Tried_ on PostgreSQL 17 and 18 on one computer, not on Neon                                                                                 |
| Hosting at ₹0 for a non-commercial pilot                     | **READY WITH LIMITATIONS** | _Read:_ Vercel Hobby and Neon Free fit. Monthly limits, no promise to stay up, may be removed without notice                                 |
| Pull request                                                 | **READY**                  | Open, no conflicts. Merging needs your word                                                                                                  |
| GitHub's own checks on this code                             | **READY**                  | All four green on `9864722`, after one real fault was found and fixed ([report](TEST_REPORT.md)). Look at the newest commit before merging   |
| Live site: HTTPS, speed, live updates, Neon falling asleep   | **NOT VERIFIED**           | Needs your accounts                                                                                                                          |
| Real iPhone and Android, real screen reader                  | **NOT VERIFIED**           | Needs a live site and people                                                                                                                 |
| Privacy page: who runs the site                              | **BLOCKED**                | Needs your name and an address                                                                                                               |
| Pilot plan                                                   | **READY**                  | [PILOT.md](PILOT.md)                                                                                                                         |
| Business use                                                 | **BLOCKED**                | The free host forbids it ([comparison](COMMERCIAL.md#3-hosting-at-0))                                                                        |

## What was tried

Details, with every run that failed: [TEST_REPORT.md](TEST_REPORT.md).

| Check                                           | On                            | Result                                      |
| ----------------------------------------------- | ----------------------------- | ------------------------------------------- |
| Unit and integration, with coverage             | `9864722`, here and on GitHub | 940 passed, 4 skipped                       |
| The same services on PostgreSQL 17              | `9864722`, here and on GitHub | 413 passed                                  |
| Chromium, desktop and phone size                | `9864722`, on GitHub          | 175 passed, 3 skipped                       |
| Firefox / WebKit, desktop                       | `e3d6c92`                     | 88 passed, 1 skipped / 88 passed, 1 skipped |
| WebKit at iPhone size, seven files              | `e3d6c92`                     | 32 passed                                   |
| Types, lint, SQLite migrations, `npm audit`     | `e3d6c92`                     | Clean, 0 found                              |
| Hosting build and every workflow, PostgreSQL 17 | `e3d6c92`                     | 17 of 17                                    |
| First deployment and its faults, PostgreSQL 18  | `497963d`                     | 16 of 16                                    |

The app is the same in `e3d6c92` and `497963d`. `9864722` changes how it opens a **SQLite** database, in one file (`src/server/db.ts`); with PostgreSQL, which the
site uses, the same settings reach the database as before. This table ends there; what was run after it is in
the description of the [pull request](https://github.com/rkslakshay/tournament-manager/pull/2).

## Security, as far as a small pilot needs it

Reviewed by its author and tests only ([SECURITY.md](SECURITY.md)). That is not an outside review.

- **Nothing critical is known.**
- **Risks to handle in the pilot:** an admin link that is passed on or lost ([what to do](PILOT.md#if-something-happens)); an invite code that goes round;
  free limits used up on a busy day; backups that nobody makes; no alarm.
- **Before a business:** an outside review, accounts, an alarm, automatic backups, terms and privacy checked by a professional.

## Gate 1: put it online

In this order. Steps marked **you** need your account or decision; the others can be prepared for you.

1. [ ] **You:** decide the name and address for the privacy page, and that the pilot is free of money.
2. [x] The branch is pushed and the [pull request](https://github.com/rkslakshay/tournament-manager/pull/2) is open.
3. [ ] `check`, `audit`, `e2e (Chromium)` and `postgres` are green on its **newest** commit.
4. [ ] **You:** allow the merge into `main` (an ordinary merge commit).
5. [ ] **You:** create the Neon database, then the Vercel project, with **all five settings before the first deployment**
       ([steps 2 and 3](DEPLOYMENT.md#step-2-create-the-database-neon)). No card, no trial. If a page demands a card, stop.
6. [ ] **You:** decline the training of AI in Vercel; set `NEXT_PUBLIC_SITE_URL`; redeploy.
7. [ ] `npm run check:live -- https://…`: every line `ok`. Then the [checks by hand](DEPLOYMENT.md#step-6-check-the-live-site).

**The first deployment has no old data:** Neon starts empty, so there is nothing to migrate and nothing to lose. Your `prisma/dev.db` is not
involved. It needs a [migration of its own](DEPLOYMENT.md#sqlite-migrate-a-copy-then-swap) before you can use it with this code.

### Settings

| Name                                | Needed                | Where it comes from                                                                            |
| ----------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                      | yes, secret           | Neon, pooled, with the [ending from the guide](DEPLOYMENT.md#step-3-create-the-website-vercel) |
| `DIRECT_URL`                        | yes, secret           | Neon, direct                                                                                   |
| `CREATE_CODE`                       | for the pilot, secret | You make it up                                                                                 |
| `OPERATOR_NAME`, `OPERATOR_CONTACT` | for the pilot, public | You decide                                                                                     |
| `NEXT_PUBLIC_SITE_URL`              | yes, public           | Vercel, after the first deployment                                                             |
| all others                          | no                    | [Defaults](DEPLOYMENT.md#environment-variables)                                                |

### If it goes wrong

| Where                                 | What to do                                                                                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| A check on GitHub is red              | Do not merge. `main` is unchanged                                                                                                        |
| The first build fails                 | Nothing is online. [Table of messages](DEPLOYMENT.md#if-something-goes-wrong), then Redeploy                                             |
| The migration fails or is interrupted | [Recovery](DEPLOYMENT.md#postgresql-the-migration-failed). While the database is still empty: delete the Neon project and make a new one |
| A later version is broken             | [Instant Rollback](DEPLOYMENT.md#going-back-to-an-earlier-version), one version back. It does not bring back data                        |
| Data is damaged                       | [Restore](DEPLOYMENT.md#postgresql-restore-a-backup) into a new database and point the site at it (_tried_)                              |
| It has to go offline at once          | Vercel → **Settings → General → Pause Project**                                                                                          |

## Gate 2: invite the first club

- [ ] Gate 1 is done, and `check:live` was `ok` on two different days.
- [ ] A backup of the live database was restored into a second, empty database, and its counts are equal.
- [ ] [REAL_TOURNAMENT_TEST.md](../REAL_TOURNAMENT_TEST.md) was gone through on the live site with a real iPhone and a real Android phone. Every **(must)** passes.
- [ ] The privacy page shows your name and address, and you answer mails that arrive there.
- [ ] **You** chose the first club.
