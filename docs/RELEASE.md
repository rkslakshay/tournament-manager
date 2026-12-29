# The first release

Written on 2026-12-30 for `feature/pilot-foundation`. **Nothing is pushed, merged or online.** Three kinds of statement: _tried_ (here, on one computer),
_read_ (on the page of a provider), _open_ (nobody knows yet).

## Ready or not

| Part                                                         | Status                     | Why                                                                                                          |
| ------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Code, tests, production build                                | **READY**                  | _Tried:_ all suites and three browser engines on `e3d6c92`. Only documents changed since                     |
| Database: first set-up, migration, backup, restore, recovery | **READY WITH LIMITATIONS** | _Tried_ on PostgreSQL 17 and 18 on one computer, not on Neon                                                 |
| Hosting at ₹0 for a non-commercial pilot                     | **READY WITH LIMITATIONS** | _Read:_ Vercel Hobby and Neon Free fit. Monthly limits, no promise to stay up, may be removed without notice |
| Pull request                                                 | **BLOCKED**                | Needs your word                                                                                              |
| GitHub's own checks on this code                             | **NOT VERIFIED**           | They run when the branch is pushed                                                                           |
| Live site: HTTPS, speed, live updates, Neon falling asleep   | **NOT VERIFIED**           | Needs your accounts                                                                                          |
| Real iPhone and Android, real screen reader                  | **NOT VERIFIED**           | Needs a live site and people                                                                                 |
| Privacy page: who runs the site                              | **BLOCKED**                | Needs your name and an address                                                                               |
| Pilot plan                                                   | **READY**                  | [PILOT.md](PILOT.md)                                                                                         |
| Business use                                                 | **BLOCKED**                | The free host forbids it ([comparison](COMMERCIAL.md#3-hosting-at-0))                                        |

## What was tried

Details, with every run that failed: [TEST_REPORT.md](TEST_REPORT.md).

| Check                                           | On        | Result                                      |
| ----------------------------------------------- | --------- | ------------------------------------------- |
| Unit and integration, with coverage             | `e3d6c92` | 940 passed, 4 skipped                       |
| The same services on PostgreSQL 17              | `e3d6c92` | 413 passed                                  |
| Chromium, desktop and phone size                | `e3d6c92` | 175 passed, 3 skipped                       |
| Firefox / WebKit, desktop                       | `e3d6c92` | 88 passed, 1 skipped / 88 passed, 1 skipped |
| WebKit at iPhone size, seven files              | `e3d6c92` | 32 passed                                   |
| Types, lint, SQLite migrations, `npm audit`     | `e3d6c92` | Clean, 0 found                              |
| Hosting build and every workflow, PostgreSQL 17 | `e3d6c92` | 17 of 17                                    |
| First deployment and its faults, PostgreSQL 18  | `497963d` | 16 of 16                                    |

The app is the same in both commits: `git diff e3d6c92 497963d -- src prisma scripts package.json` is empty.

## Security, as far as a small pilot needs it

Reviewed by its author and tests only ([SECURITY.md](SECURITY.md)). That is not an outside review.

- **Nothing critical is known.**
- **Risks to handle in the pilot:** an admin link that is passed on or lost ([what to do](PILOT.md#if-something-happens)); an invite code that goes round;
  free limits used up on a busy day; backups that nobody makes; no alarm.
- **Before a business:** an outside review, accounts, an alarm, automatic backups, terms and privacy checked by a professional.

## Gate 1: put it online

In this order. Steps marked **you** need your account or decision; the others can be prepared for you.

1. [ ] **You:** decide the name and address for the privacy page, and that the pilot is free of money.
2. [ ] **You:** allow the push and the pull request below.
3. [ ] `check`, `audit`, `e2e (Chromium)` and `postgres` are green on GitHub.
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

## The pull request, ready to use

From `feature/pilot-foundation` into `main`. 60 commits up to `497963d`, and the one with this document. `main` has nothing that the
branch lacks, so there are no conflicts. Exact lists at any time:

```powershell
git log --oneline origin/main..feature/pilot-foundation
```

```powershell
git diff --stat origin/main..feature/pilot-foundation
```

**Title:** Pilot release: helpers, team sign-up, backups, safer changes

**Description:**

> Everything needed for a first trial with invited clubs. Not deployed yet.
>
> **New for organizers**
>
> - Helpers get links of their own, as scorekeeper or co-organizer; the history names them
> - Teams sign up on the public page; the organizer accepts or declines
> - Backup file, restore as a new tournament, next edition with the same teams
> - Mail the admin link to yourself; remove a tournament for good
>
> **New for whoever runs the site**
>
> - Invite code, contact on the privacy page, `/api/health`, `check:live`, a check of the settings
> - Scripts to take a tournament down and to replace a lost admin link
> - One tried runbook for deployment, migrations, backups and recovery
>
> **Safer**
>
> - Changes to one tournament happen one after the other; a replaced admin link ends changes already on their way
> - Limits count across servers; Content-Security-Policy on every page; logs without names or codes
> - Known weak packages replaced; `npm audit` finds nothing
>
> **Database:** two new migrations each for SQLite and PostgreSQL. They only add. Local databases need the steps in `docs/DEPLOYMENT.md`.
>
> **Tested** on one Windows computer: 940 unit and integration tests, 413 on PostgreSQL 17, all browser tests in Chromium, Firefox and WebKit, and the
> hosting build with every workflow on PostgreSQL 17 and 18. **Not tested:** a live host, real phones, a real screen reader. No outside security review.

<details>
<summary>The 60 commits</summary>

- `cd91e72` chore(docs): film the demo in motion, take still pictures without it
- `ad22c16` docs: pictures and README demo of the redesigned app
- `ffd7ecb` docs: correct outdated statements and link the remaining pictures
- `b2a8d9b` perf(engine): keep option counts between placements, so large leagues schedule in under a second
- `7bf2e5a` fix: apply the limit of 1,500 matches to every format
- `ac71b0c` fix(api): refuse text that cannot be stored with a clear message
- `d5ba6bf` docs: match limit, scheduler measurements and text rules
- `1d9adaf` fix: change one tournament at a time, so simultaneous saves cannot leave it stuck
- `345308f` docs: one change at a time per tournament, with the races measured before and after
- `d13c1fa` test: allow more time to prepare a test database
- `de2e070` feat: let organizers remove a tournament for good
- `492022f` perf: keep the public view until its tournament changes
- `996d315` feat: add a privacy page and keep tournaments out of search engines
- `2ad6b1f` docs: limits, public view, removal and privacy, with measurements
- `4a096ef` feat(api): count limits across servers and ignore claimed addresses
- `74b7b5b` feat: add a read-only check for SQLite databases
- `373bf61` docs: one tried runbook for migrations, backups and recovery
- `65d4dc4` feat: enforce a content security policy on every page
- `2c6176a` feat: log problems as single lines without names or codes
- `b7a8497` fix: fail the PostgreSQL tests when the server does not start
- `6535e60` ci: read-only jobs with a time limit, and a check for risky migrations
- `1506563` docs: script policy, monitoring, release checks, second backup, upgrade plan
- `e900438` chore(deps): update Vitest to 4.1.12
- `1c32193` test: pin down what requests and stored data rely on
- `315862b` chore(deps): update zod to 4.6.7
- `eeb6f14` chore(deps): give Next.js a patched postcss
- `b048f9f` chore(deps): give the Prisma command line patched packages
- `09218f8` docs: how the vulnerable packages were replaced, and what waits
- `8faddaf` Merge branch 'fix/phase3c-dependency-vulnerabilities' into integration/podium-release-candidate
- `1344221` Merge branch 'docs/redesign-visual-refresh' into integration/podium-release-candidate
- `7203d17` fix(live): do not miss a change made while the page connects
- `32af78e` docs: one set of facts for the joined branches
- `7a7f937` fix(forms): keep what is typed before the page's scripts arrive
- `7555a01` fix(dashboard): arrow keys move the live matches card by card
- `d8c0ad8` fix(admin): do not draw the page again to clean the address
- `9aaa5b4` test: check what Share copies in every browser
- `dd1d652` test: early choices in lists, boxes and sliders; wait until the page rests
- `ee8ff1d` docs: early typing, arrow keys, and the results in three browsers
- `8a5a980` test: keep every browser test away from the computer's clipboard
- `229b941` fix(live): do not let an older answer replace a newer one
- `1043631` test: do not drag in WebKit, which replaces the computer's clipboard
- `86d54fd` docs: final local checks, what CI leaves out, and the clipboard
- `6160711` fix(security): check the admin code again when a change gets its turn
- `a6d52fe` fix(admin): show what is saved when answers are late or lost
- `21d9cba` test: keep the clipboard out of reach in more ways, and close pages left open
- `8a83ff5` ci: check SQLite migrations against the schema and packages for weaknesses
- `4228d00` docs: results on the hardened release candidate, and why WebKit failed before
- `21f6cd5` style: format the ESLint settings
- `e86dca9` docs: say how far Podium is tested, and publish through pull requests
- `00f5563` docs: results for the pull request, with the failure that is not explained
- `8fd342e` test: check the reading limit without 3,000 whole requests
- `4be9875` docs: results on the last commits, and the unit test that measured the computer
- `db3fad4` feat: helpers with roles, team sign-up, backups and invite codes on the server
- `ae9477f` feat: operator tools for a trial: contact, check of the settings, takedown
- `d8aad6e` feat: screens for helpers, team sign-up, backups and invite codes
- `71f01d9` fix: a helper's link no longer replaces the owner's on the owner's own device
- `c6bfaf4` docs: plan for a commercial product, and the pilot features
- `9f447f2` fix: refuse changed backups that would break the restored tournament
- `e3d6c92` feat: ways back in after losing the admin link
- `497963d` docs: hosting build proven locally, gates and plan for an invited trial

</details>
