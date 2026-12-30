# Test report

Results actually observed, newest first. Machine: Windows 11, Node 24.19. Nothing here ran on a live
Vercel or Neon account.

## Before the first private deployment (2026-12-30)

On this computer, with throwaway databases. **Not on Vercel or Neon.**

| What                                                         | On                                  | Result                                        |
| ------------------------------------------------------------ | ----------------------------------- | --------------------------------------------- |
| GitHub, all four jobs on `main`                              | `837bc03`                           | Green: 941, 414 and 175 passed, 0 weaknesses  |
| First deployment and its faults, PostgreSQL 18.6             | `837bc03`                           | 18 of 18                                      |
| Hosting build and every workflow, PostgreSQL 17              | `837bc03` with the new `check:live` | 18 of 18                                      |
| The hosting build without any setting                        | `837bc03`                           | Stops with `P1012`, before it builds the site |
| `check:live` on a locked site (a stand-in for Vercel's lock) | The new `check:live`                | All 6 cases as expected                       |

The six cases: the right secret opens a locked site; without one, or with a wrong one, the checks fail; a site that is not locked fails **Strangers are kept
out**; an open site is checked as before. The secret was never printed, and never sent on when a login page redirected. Each run also fails
`https`, which this computer does not have.

## The merged code, and a release by hand (2026-12-30)

On this computer, with throwaway databases. **Not on Vercel or Neon.**

| What                                             | On        | Result                                       |
| ------------------------------------------------ | --------- | -------------------------------------------- |
| GitHub, all four jobs on `main`                  | `23814b9` | Green: 940, 413 and 175 passed, 0 weaknesses |
| First deployment and its faults, PostgreSQL 18.6 | `23814b9` | 18 of 18 at the first try                    |
| Hosting build and every workflow, PostgreSQL 17  | `01cb172` | 18 of 18                                     |
| Unit and integration, with coverage              | `01cb172` | 941 passed, 4 skipped                        |

New in the rehearsal: the demo tournaments loaded twice without touching others, and a changed invite code (the old one is refused after the
restart). New in the workflows: a server started **without** `CREATE_CODE` says so in its log, `check:live` fails on it, and nothing is created.

- **As before:** after all connections were cut, the first visitor sees one error and the next do not; `check:live` fails on `https`, which this computer does not have.
- `vercel.json` with automatic deployments off is valid by [Vercel's own schema](https://openapi.vercel.sh/vercel.json). **Whether Vercel then behaves as its pages say: not tried.**
- Not repeated, because nothing they test changed: the browser suites.

## On GitHub, and the fault it found (2026-12-30)

[Pull request 2](https://github.com/rkslakshay/tournament-manager/pull/2). GitHub runs every job twice, for the push and for the pull request.

| Commit    | `check`                | `audit` | `e2e (Chromium)`           | `postgres` |
| --------- | ---------------------- | ------- | -------------------------- | ---------- |
| `1b800db` | **Failed, both times** | Passed  | Not run: waits for `check` | Not run    |
| `9864722` | 940 passed, 4 skipped  | 0 found | 175 passed, 3 skipped      | 413 passed |

**The fault:** "many teams added at once" ended after exactly 5 seconds with "Other changes are still being saved", and once also the test after it. With SQLite, each
change that waited for the file blocked a whole thread of Prisma's engine. This computer has 16; with four, 12 changes at once took all of
them, and the one that held the file could not go on. Seen here too, each time, with `TOKIO_WORKER_THREADS` at 4, 3 and 2. So it was a fault of the app with SQLite,
soonest on a small computer; 30 changes at once were enough on this one, where 16 of them were refused. **PostgreSQL waits differently and was not affected.**

**Repaired:** SQLite gets one connection, so changes wait in line without blocking anybody. The test now sends 40 changes at once: before the repair it failed on
this computer as well, afterwards all server tests pass even with two threads.

**The price:** with SQLite, readers now wait for the change before them. Measured: 0.01 to 0.3 seconds for results and starts, 2.2 seconds for a schedule of the largest
league (54 teams, 1,431 matches). The file that is opened, its settings and the undoing of failed changes are the same as before.

GitHub does not run Firefox, WebKit or the hosting build. The 4 skipped tests need PostgreSQL and run in `postgres`; the 3 are made for the other screen size.
GitHub also warns that two of its ready-made steps (`checkout@v4`, `setup-node@v4`) were written for Node 20; they work.

## A first deployment, and what can go wrong with it (2026-12-30)

`497963d` in a fresh copy made with `npm ci`, with the settings of the guide, on **PostgreSQL 18.6**, which the guide has you create (until now only 17
was tried). On this computer: **not on Vercel or Neon.** The app is the same as in the report below, so its suites were not run again.

| Step                                                             | Result                                                                                                                                                         |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build:prod` into an empty database                              | Clean, 8 migrations; no difference to the schema                                                                                                               |
| Groups and knockout, 8 teams, 2 venues, 16 results               | No team or venue twice in a slot; the knockout fills itself; tournament completed                                                                              |
| All connections cut in the middle of use                         | One request with an error, then normal. A change sent then is refused with an error, not half saved                                                            |
| 12 connections cut after a rest, as when Neon falls asleep       | 0 of 12 failed after 302 s with Prisma's own setting, and after 8 s with `max_idle_connection_lifetime=5`; 12 of 12 when the rest was shorter than the setting |
| Database stopped and started again; missing when the site starts | An error without details, then normal by itself                                                                                                                |
| A migration with an error, on a site in use                      | The build stops, nothing of the file stays, the site goes on; repaired as the guide says                                                                       |
| A migration interrupted by force                                 | **PostgreSQL finished it, Prisma lists it as failed.** The way out in the guide was wrong for this and is corrected: `--applied`                               |
| Backup, restore into an empty database, site moved there         | All counts equal, the public view the same, the admin link works                                                                                               |
| The log of the site                                              | No code, password, address or team name                                                                                                                        |
| `check:live`                                                     | 7 of 8. "Uses https" cannot be true on `localhost`                                                                                                             |

**Runs that were not clean:** the first had 6 failures and the second 2. One was the wrong advice for an interrupted migration, and one more followed
from it. The others were faults of the rehearsal script: it read Windows line endings as a team, looked for a rule that public pages do not have on
purpose, and tried to replace a file that Windows keeps open while the site runs, with three more following from that. The third run was clean, 16 of 16.

## The hosting build, and every engine (2026-12-27 and 29)

All of `e3d6c92`, on this computer, in a fresh copy made with `npm ci`, one suite at a time. The commit after it changes only
documents. **Nothing here ran on Vercel or Neon:** this is their build command and settings against PostgreSQL 17 on the same computer.

| Check                                                                                            | Result                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build:prod` with the settings from [DEPLOYMENT.md](DEPLOYMENT.md#environment-variables) | Clean; 8 migrations applied; a second time: none left; no difference to the schema                                                                                                                                                                                                      |
| The running result, 17 steps, each compared with the database                                    | All passed: invite code, organizer, helpers and their limits, sign-up, eight teams at once with one name, approval, result, history, public page, backup, restore, next edition, a stopped helper, a new admin link, takedown, removal, a broken database, a log without codes or names |
| `check:live` against it                                                                          | 7 of 8. "Uses https" cannot be true on `localhost`                                                                                                                                                                                                                                      |
| A database from before Phase 16 with 200 tournaments and 1,600 matches                           | Migrated in under 0.1 s, all 5,400 earlier rows unchanged; dumped and restored, every row equal                                                                                                                                                                                         |
| Types, lint, SQLite migrations against the schema, `npm audit`                                   | Clean, 0 found                                                                                                                                                                                                                                                                          |
| Formatting                                                                                       | One file, `RESEARCH_CATALOGUE.md`, is not in Prettier's style. It is generated and was so before                                                                                                                                                                                        |
| `npm run test:cov`                                                                               | 940 passed, 4 skipped; 96.6% of statements, engine 100% of lines                                                                                                                                                                                                                        |
| `npm run test:pg`                                                                                | 413 passed                                                                                                                                                                                                                                                                              |
| 1,000 backup files changed at random, in 5 formats                                               | No server error; whatever was accepted could be played to the end                                                                                                                                                                                                                       |
| Chromium, desktop and phone                                                                      | 175 passed, 3 skipped (made for the other screen size)                                                                                                                                                                                                                                  |
| Firefox (build 1572), all desktop tests                                                          | 88 passed, 1 skipped                                                                                                                                                                                                                                                                    |
| WebKit (build 2388), all desktop tests                                                           | 88 passed, 1 skipped                                                                                                                                                                                                                                                                    |
| WebKit as an iPhone 14, seven files                                                              | 32 passed                                                                                                                                                                                                                                                                               |

**Found and fixed:** a changed backup file with matches that wait for each other in a circle was accepted, and every later result
failed; an id of the wrong kind in it gave a server error.

**Runs that were not clean:**

| Run                               | Result                                | Cause                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`, first                   | Stopped                               | No internet: Prisma's server was not found. The second went through                                                                                                                                                                                                                                                                                                                 |
| Firefox, first                    | 1 failed: accessibility checks, light | Its limit of 60 s, on battery with up to 82 threads waiting                                                                                                                                                                                                                                                                                                                         |
| WebKit, first                     | Not valid, no test ran                | The build took over 5 minutes at 100% load; then the laptop slept                                                                                                                                                                                                                                                                                                                   |
| Rehearsal of the migration, twice | PostgreSQL never opened its port      | **The same stall as before `build:prod` in the last phase.** Windows could not end the process even by force, and its network driver (AFD) logged an error at that time: a fault below any program. The drivers of the K7 security software are loaded and one of them was named in earlier crashes, which makes it the first suspect, not proven. Done without the network instead |

## Ready for invited clubs (2026-12-27)

The branch `feature/pilot-foundation`, on this computer. Not on GitHub, not on a host.

| Check                                                             | Result                                                                                                                                                                |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint of the app, tests and scripts; types                         | Clean                                                                                                                                                                 |
| `npm test`                                                        | 936 passed, 4 skipped                                                                                                                                                 |
| Coverage, one test earlier                                        | 96.6% of statements; engine 100% of lines, 95.2% of branches                                                                                                          |
| `npm run test:pg` (PostgreSQL 17, thrown away after)              | 409 passed; no difference between migrations and schema                                                                                                               |
| `npm audit`                                                       | 0 found                                                                                                                                                               |
| `npm run build:prod`                                              | **Not checked.** The try got stuck connecting to its throwaway database, before the build began. An ordinary build passed earlier the same day, before the last fixes |
| Chromium, desktop and phone, all tests                            | 175 passed, 3 skipped (made for the other screen size)                                                                                                                |
| Firefox and WebKit: new screens, access, whole run, accessibility | 27 of 30, then the two files with failures: 19 of 20, then 5 of 5                                                                                                     |

**Runs that were not clean:**

| Run                       | Result                               | Cause                                                                                                                       |
| ------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| First of all, Chromium    | Could not start                      | Windows crashed in a driver of the security software; afterwards no program could open a network port for a while           |
| Chromium, all tests       | 5 failed                             | **Faults of the new screens, fixed:** a second message beside the page's own (3), text small enough that phones zoom in (2) |
| Firefox and WebKit, first | 3 failed                             | **The second message again,** now fixed at its cause (2); a new test that reloaded too early (1)                            |
| Firefox and WebKit, again | 1 failed: `device-access.spec.ts:97` | The limit of 60 s. A local AI program used the processor, tests took two to four times as long; then 5 of 5                 |

Not tried: real phones, a real screen reader, a live host, and the other test files in Firefox and WebKit.

## Preparing the pull request (2026-12-26)

All of `e86dca9`, on this computer, in a fresh copy made with `npm ci`; no second tries. The commits after `8a83ff5` changed
documents and the layout of one settings file, not the app or its tests.

| Check                                                        | Result                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------- |
| Migrations, SQLite schema, lint, types, production build     | All clean                                                      |
| `npm run test:cov`                                           | 876 passed, 4 skipped; engine 100% of lines, 95.2% of branches |
| `npm run test:pg` (PostgreSQL 17, thrown away after)         | 349 passed; no difference between migrations and schema        |
| `npm run build:prod`, the build command for Vercel, run here | Clean; 10 of 10 checks of the running app on PostgreSQL 17     |
| `npm audit`                                                  | 0 found                                                        |
| Chromium 156, desktop and phone                              | 165 passed, 3 skipped (made for the other screen size)         |
| The desktop tests in Firefox (build 1572)                    | 83 passed, 1 skipped                                           |
| The desktop tests in WebKit 27.2 (build 2388)                | 83 passed, 1 skipped                                           |
| Five files of tests in WebKit as an iPhone 14                | 24 of 25, then twice 25 of 25                                  |

**Runs that were not clean, all of them:**

| Run                                | Result                                       | What was going on                                                                                                                |
| ---------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| First, all three                   | Firefox 2 failed, WebKit 3, iPhone size 3    | Other projects at work, up to 170 threads waiting for a processor; all were time limits                                          |
| Second, all three                  | Firefox 66 failed, WebKit 66, iPhone size 19 | Not valid: the copy still had the database client for PostgreSQL from the check before. A mistake in the testing, not in the app |
| Third, iPhone size                 | 1 failed: `live-shelf.spec.ts:116`           | Waited 5 s for the organizer page after opening it, near a short rise in load                                                    |
| The failed test, 40 times          | 30 passed, then stopped                      | Windows crashed in a driver of the security software                                                                             |
| The same again, from the beginning | **40 of 40 passed**, 2.5 to 4.2 s each       | A quiet computer                                                                                                                 |

**The same once more, on `00f5563`,** which changed only documents. Chromium, Firefox and WebKit gave the same clean results. The rest did not at first:

| Run                   | Result                                                       | What was going on                                                     |
| --------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------- |
| Unit tests, first     | 8 failed, all time limits and one file still open after them | Another program used all processors, 150 to 240 threads waiting       |
| PostgreSQL 17, first  | Stopped: no connection to the new database server            | The same, up to 430 waiting                                           |
| iPhone size, first    | 5 failed, all while waiting for a page                       | The same, about 250 waiting, in just those minutes                    |
| Unit tests, second    | 1 failed: reading limit, over its 30 s                       | A laptop on battery. **A weakness of the test, now fixed,** see below |
| PostgreSQL 17, second | 349 passed                                                   | Quiet                                                                 |
| iPhone size, second   | 2 failed; not valid                                          | The battery ran empty and the laptop slept for 11 hours               |

- **The reading limit** was tested with 3,001 whole requests in a row. They took 2 s alone but 7 to 18 s among all other tests, and
  more on battery. Now three go through the route and the others are only counted, in 0.2 s. The test still fails when the limit is
  2,999 or 3,001, or when the route does not count. The app did not change.
- **The one failure of `live-shelf.spec.ts:116` is not explained.** It did not come back in 70 further runs of that test alone, nor in
  the whole iPhone-size runs after it. It fits the late pages described below, but its recording was overwritten, so that is likely
  and not proven. Nothing was changed to make it pass.
- **What to expect:** on a computer that is busy, on battery or asleep, these tests can run out of time. No time limit was raised.
- **The clipboard:** its count did not move during the 40 repeats and the first whole iPhone-size run after them. During the second
  it moved five times; each time Windows named another program in daily use as the owner, never a browser of the tests. During the
  very first run it moved too, and who moved it was not recorded.

**GitHub CI** has still not run for this branch, and nothing ran on Vercel or Neon. The results for the last commit are in the
description of the pull request.

## Release candidate, hardened (2026-12-26)

All of `8a83ff5`, on this computer. Every browser row is one uninterrupted run in one browser session, with a production
build, a new SQLite file and no second tries. Playwright 1.64.1.

| Check                                                                 | Result                                                         |
| --------------------------------------------------------------------- | -------------------------------------------------------------- |
| New copy of the repository: `npm ci`, migrations, schema, lint, types | All clean                                                      |
| There: `npm run test:cov`                                             | 876 passed, 4 skipped; engine 100% of lines, 95.2% of branches |
| There: `npm run test:pg` (PostgreSQL 17, thrown away after)           | 349 passed; no difference between migrations and schema        |
| There: `npm audit`                                                    | 0 found                                                        |
| `npm run test:e2e` (Chromium 156, desktop and phone)                  | 165 passed, 3 skipped (made for the other screen size)         |
| The desktop tests in Firefox (build 1572)                             | 83 passed, 1 skipped                                           |
| The desktop tests in WebKit 27.2 (build 2388), **in one piece**       | 83 passed, 1 skipped                                           |
| Five files of tests in WebKit as an iPhone 14                         | 25 passed                                                      |

The 4 skipped unit tests need PostgreSQL and run there. The builds of Firefox and WebKit are newer than the ones
Playwright 1.64.1 is made for (1555 and 2370); the right ones are not installed here.

**Why WebKit failed in one piece before.** Runs that were not clean, all of them:

| Run                                       | Result        | What else was going on                                                            |
| ----------------------------------------- | ------------- | --------------------------------------------------------------------------------- |
| Before any change                         | 3 failed      | Other projects working on this computer                                           |
| With forgotten pages closed               | 1 failed      | The same; another test than before                                                |
| The same without recordings               | 5 failed      | The same; laptop unplugged on the way                                             |
| Chromium and WebKit, both stopped by hand | 1 failed each | The laptop slept for 10 hours; another project used all 16 processors for minutes |

- **Different tests failed each time,** most of them while waiting 5 s for something that a page shows once its scripts run.
- **It is not Podium:** an empty page, without our code or server, took WebKit up to 21 s to open at such times, and Chromium,
  measured in turns with it, up to 22 s. Dozens of threads were then waiting for a processor.
- **Late, never missing:** of 40 pages opened in WebKit under load with 60 s of patience, all came alive, the slowest 12.5 s
  after loading. Chromium needed 0.9 s at most.
- **Our part:** a visitor's page left open by the removal test kept running behind all later tests. With it, the 320 px test took 25 s
  instead of 12 s. Such pages are closed after each test now.
- **On a quiet computer** (nothing waiting for a processor) the whole suite takes 8.4 minutes instead of 17 and passes. That is one
  clean run, not a series. No time limit was raised and no test skipped. On a busy computer WebKit can fail again.
- **Not explained:** this build of WebKit sometimes collects tens of thousands of open handles during a run. Tests passed with
  30,000 of them, and empty pages were slow with 200, so they are not the reason.

**The clipboard:** Windows counts changes to it. During the four browser runs above the count did not move. A test
(`e2e/isolation.spec.ts`) checks with made-up events that no page can read, paste, copy or cut, or drag in WebKit. A test
that sets out to get around this still could, for example by starting a browser of its own.

**GitHub CI** has not run for this branch; its new steps were tried here, each with a case that must fail.

## Before publishing (2026-12-25)

All on this computer. Unit, PostgreSQL, Chromium and Firefox tests, and WebKit in one run, are of `229b941`, which has
the last change of the app. After it only the reordering test changed; WebKit in parts ran again with that.

| Check                                                | How         | Result                                                         |
| ---------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| `npm run test:cov`                                   | One run     | 858 passed, 4 skipped; engine 100% of lines, 95.2% of branches |
| `npm run test:pg` (PostgreSQL 17, thrown away after) | One run     | 331 passed; no difference between migrations and schema        |
| `npm run test:e2e` (Chromium, desktop and phone)     | One run     | 157 passed, 3 skipped (made for the other screen size)         |
| The desktop tests in Firefox                         | One run     | 79 passed, 1 skipped                                           |
| The desktop tests in WebKit                          | **One run** | 78 passed, 1 skipped, **1 failed**                             |
| The same                                             | Three parts | 79 passed, 1 skipped                                           |
| Five files of tests in WebKit as an iPhone 14        | One run     | 23 passed                                                      |
| Lint, types, `npm audit`                             | &nbsp;      | Clean, clean, 0 found                                          |

- **WebKit has no clean single run.** `a saved result never covers the next match (320px)` failed in the last three, after
  about 60 tests in one browser, which has become very slow by then. In a fresh browser it passes.
- **The computer's clipboard:** while the Share test was being written, a version that was never committed pasted what
  somebody had copied on this computer, and that showed in its output. WebKit on Windows uses the real clipboard. Now
  no page of a test gets it (`e2e/test.ts`), and lint refuses the ways around that. A count that Windows keeps of
  changes to the clipboard then showed one more: **dragging in WebKit replaced what was in it**, so there the
  teams are reordered with the button. No test shows any more that a browser really copies, only what the app gives it
  to copy, and dragging is not tested in WebKit.
- **GitHub CI** did not run for this branch. What it checks, and what not: [DEPLOYMENT](DEPLOYMENT.md#before-every-release).

## Early typing and arrow keys (2026-12-25)

On `integration/podium-release-candidate`, all on this computer. Unit and PostgreSQL tests ran on `9aaa5b4`, which has
the last change of the app; browser tests ran on `dd1d652`, which only corrects two tests.

| Check                                                 | Result                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------ |
| `npm run test:cov`                                    | 858 passed, 4 skipped; engine 100% of lines, 95.2% of branches           |
| `npm run test:pg` (PostgreSQL 17, thrown away after)  | 331 passed; no difference between migrations and schema                  |
| `npm run test:e2e` (Chromium, desktop and phone)      | 155 passed, 3 skipped (made for the other screen size)                   |
| The desktop tests in Firefox                          | 78 passed, 1 skipped                                                     |
| The desktop tests in WebKit, in three parts           | 78 passed, 1 skipped                                                     |
| Five files of tests in WebKit as an iPhone 14         | 22 passed                                                                |
| Lint, types, `npm audit`                              | Clean, clean, 0 found                                                    |
| Embedding, `no-store`, busy and missing database, log | As in the section below, in all three browsers where a browser is needed |

- **All 12 failures in WebKit from the section below are gone** without waiting anywhere: the tests type as early as before.
- **WebKit in one piece** fails one test, `a saved result never covers the next match (320px)`, always as about the 60th
  in the same browser: by then even an empty tab takes 2 s to open. In a fresh browser it passes, with the same code.
- **Kept on purpose:** in WebKit, Enter in the sport field goes to the open list of suggestions first, on any website.
- New tests hold back the scripts of a page until something was typed, so they do not depend on speed. Each failed before.
- **Not run:** GitHub CI (not pushed), Vercel and Neon (never), Safari on an Apple device.

## All finished branches together (2026-12-25)

On `integration/podium-release-candidate`. Unit, PostgreSQL and the first browser run were on merge `1344221`; that
browser run failed once, for a real reason (below). The browser runs in the table are with the fix, `7203d17`.

| Where                                          | Check                                                                | Result                                                                                  |
| ---------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| This computer                                  | `npm run test:cov`                                                   | 858 passed, 4 skipped; engine 100% of lines, 95.2% of branches                          |
| This computer                                  | Lint, types, `npm audit`                                             | Clean, clean, 0 found                                                                   |
| This computer, PostgreSQL 17 thrown away after | `npm run test:pg`                                                    | 331 passed; no difference between migrations and schema                                 |
| This computer, production build                | `npm run test:e2e` (Chromium, desktop and phone)                     | 129 passed, 3 skipped (made for the other screen size)                                  |
| This computer, production build                | The desktop tests in Firefox                                         | 64 passed, 1 skipped, 1 failed: the test cannot ask Firefox for the clipboard           |
| This computer, production build                | The desktop tests in WebKit                                          | 53 passed, 1 skipped, 12 failed; 11 pass when the test waits 0.8 s after loading a page |
| This computer, production build                | Public page inside another site, three browsers                      | Shown and usable; admin page and dashboard refused                                      |
| This computer, production build                | `no-store` on admin page, dashboard, history, admin link, wrong code | Present                                                                                 |
| This computer, production build                | Database locked by another program                                   | 503 with a clear message after 11 s, nothing changed, the same change works afterwards  |
| This computer, production build                | Database missing                                                     | 500 without details of the database                                                     |
| This computer, production build                | Log during all that                                                  | No names, no codes                                                                      |
| GitHub CI                                      | &nbsp;                                                               | **Not run** for this branch: it is not pushed                                           |
| Vercel, Neon                                   | &nbsp;                                                               | **Never run**                                                                           |

- **The failure:** the public page of a cup stayed on "2 of 3 matches played" after the final. The result was saved
  after the page was made and before it listened for changes. `e2e/realtime.spec.ts` now does that on purpose.
- **WebKit and early typing:** the tests type before the scripts of the page are ready. In Chromium the same
  happens when scripts take 1.5 s: the name of a new tournament is lost when a sport is chosen (3 of 3 tries).
- **The twelfth in WebKit:** arrow keys do not move "Live now" on the dashboard of a narrow screen, because the list
  snaps back to its start. Playwright's WebKit is not Safari; no Apple device was used.
- The clipboard test passes in both without reading the clipboard back.

## Packages without known vulnerabilities (2026-12-25)

Each of the four steps was tested alone; the last run started from an empty `node_modules` (`npm ci`).

| Check                                                         | Before (`1506563`)                          | After                                                                             |
| ------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------- |
| `npm audit`                                                   | 14 packages: 2 critical, 6 high, 6 moderate | 0                                                                                 |
| `npm run test:cov`                                            | 843 passed, 4 skipped                       | 858 passed, 4 skipped: the same 843 and 15 new ones                               |
| Coverage of the engine                                        | 99.9% of lines, 96.9% of branches           | 100% and 95.2%, counted differently by Vitest 4; same engine, same tests          |
| `npm run test:pg`                                             | 331 passed                                  | 331 passed; no difference between migrations and schema                           |
| `npm run test:e2e`                                            | 127 passed, 3 skipped                       | 127 passed, 3 skipped                                                             |
| 31,526 inputs, zod 3 and 4                                    | 2,521 accepted                              | 2,488 accepted with the same data, 33 refused now, none accepted that was refused |
| List of 500,000 wrong items, given to zod directly            | 23 s, 1.85 GB                               | 6 ms, no memory to speak of                                                       |
| Built CSS, old and new `postcss`                              | &nbsp;                                      | Identical                                                                         |
| Prisma: generate, migrate, compare, seed, on a throwaway file | &nbsp;                                      | Same client, same number of rows                                                  |

## Policy for scripts, log, release checks (2026-12-25)

| Check                       | Result                                                                                                                                              |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:cov`          | 843 passed, 4 skipped (they need PostgreSQL), 80 files; engine 99.9% of lines, 96.9% of branches                                                    |
| `npm run test:pg`           | 331 passed, 36 files (`TEST_PG_PORT=45329`, the default since); migrations and schema: no difference                                                |
| `npm run test:e2e`          | 127 passed, 3 skipped; computer and phone size; each also fails when the policy refuses something                                                   |
| Injected scripts            | Inline script, `onerror` attribute and script of another site do not run on `/t/…`, admin, `/dashboard`. Without the policy the same `onerror` runs |
| Firefox 159, WebKit 27.2    | 8 pages each, nothing refused. WebKit sometimes reports cancelled preloads; also without the policy                                                 |
| Shown inside another site   | Public table: yes. Dashboard: no                                                                                                                    |
| No database                 | One line `database_unavailable` for a request of the API and one for a page                                                                         |
| 120 new tournaments at once | One line `limit_reached`                                                                                                                            |
| PostgreSQL cannot start     | `test:pg` before: code 0, no test ran. Now: code 1 and the reason                                                                                   |

**Not tested:** a live Vercel or Neon account, Safari on a real iPhone, the rules proposed for GitHub.

## Migration and recovery (2026-12-24 and 25)

Windows 11, NTFS, Node 24.19, Prisma 6.19.3. Throwaway copies of a database from before the latest migration
(13 tournaments, 97 teams, 224 matches, 138 changes), and a throwaway PostgreSQL 17 filled with the same rows.
The SQLite commands were taken out of the runbook itself and run in a separate folder.

| SQLite                                       | Result                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| Backup, then compared                        | Same checksum; read-only                                                  |
| Migrate a copy, compare every row, swap      | All rows the same; the original kept                                      |
| Migration that fails in its second statement | First statement stayed, `P3018`, then `P3009`; the original unchanged     |
| Rename while a program has the file open     | Refused, nothing renamed                                                  |
| Swap interrupted between the two renames     | Both files whole; back to the same checksum                               |
| The same, and the app started meanwhile      | It made an empty file of 0 bytes; moved aside, then as above              |
| Copy cut short                               | Reported as damaged                                                       |
| Program killed while writing                 | Database alone: unreadable. With its journal: repaired, all rows the same |
| Restore under a new name, migrate it, swap   | All rows the same; the broken file and its journal kept                   |
| Production build on a restored file          | 13 of 13 tournaments open; matches as in the file                         |

| PostgreSQL 17                                                  | Result                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------- |
| `pg_dump` 18, restored into an empty database                  | All rows the same                                             |
| Restore into a database with tables                            | Refused                                                       |
| `npm run db:pg:deploy` on the restored copy, then on the first | All rows the same; structure matches the schema               |
| Only `DIRECT_URL` points to it                                 | That database is migrated                                     |
| Error in the second statement of the second new file           | First file kept, nothing of the second; `P3018`, then `P3009` |
| `migrate resolve --rolled-back`, file repaired, deploy         | Applied                                                       |
| Connection ended in the middle of a file                       | Nothing of it kept; marked as failed                          |
| Another transaction reads the table for 4 seconds              | `ALTER TABLE` waited 4 seconds                                |

| Check                         | Result                                                  |
| ----------------------------- | ------------------------------------------------------- |
| Lint, types, production build | Clean                                                   |
| Unit tests                    | 835 passed in 78 files; 4 need PostgreSQL and ran there |
| Server tests, PostgreSQL      | 326 passed in 35 files                                  |
| Browser tests                 | Not repeated: nothing in the app changed                |

Not tried: anything on Neon or Vercel, a power cut, macOS, Linux and network drives.

## Limits, public view, removal and privacy (2026-12-24)

Windows 11, local production builds, throwaway databases. "Before" is the build of the previous entry.

| Check                                     | Result                                                  |
| ----------------------------------------- | ------------------------------------------------------- |
| Lint, formatting, types, production build | Clean                                                   |
| Unit tests                                | 827 passed in 77 files; 4 need PostgreSQL and ran there |
| Server tests, PostgreSQL                  | 318 passed in 34 files                                  |
| Browser tests                             | 119 passed, 3 skipped on purpose                        |
| Six faults put in on purpose              | Each made at least one test fail                        |
| Migration on a copy of a used database    | 13 tournaments and 224 matches unchanged                |
| Changed pages, 320 to 1280 px             | Looked at in light and dark; no sideways scrolling      |

Two servers on one PostgreSQL, limits at their defaults, requests shared between both:

| Requests                                          | Before       | After |
| ------------------------------------------------- | ------------ | ----- |
| 30 new tournaments from one address (limit 10)    | 20 allowed   | 10    |
| The same, claiming another address each time      | 30 allowed   | 10    |
| The same, with the table for the counts gone      | -            | 20    |
| 300 wrong codes (limit 120)                       | 240 answered | 120   |
| The organizer from that same address, after that  | Refused      | Works |
| 20 schedules of one tournament at once (limit 10) | 20 run       | 10    |

Speed, one run, median. The computer was in use, so small differences mean nothing.

| What                                           | Before | After       |
| ---------------------------------------------- | ------ | ----------- |
| Public view, 1,485 matches (588 KB)            | 84 ms  | 18 ms       |
| The same, 100 at once, until the last          | 2.2 s  | 0.5 s       |
| The same, nothing changed                      | 588 KB | 0 KB, 15 ms |
| Public view, 28 matches                        | 29 ms  | 15 ms       |
| HTML page, 1,485 matches                       | 345 ms | 333 ms      |
| Reads while the largest schedule is made (3 s) | 59 ms  | 18 ms       |
| 200 reads and 20 saves at once, 5 connections  | 6.7 s  | 2.6 s       |
| Saving a result, 28 matches                    | 28 ms  | 36 ms       |
| Saving a result, 1,485 matches                 | 96 ms  | 141 ms      |
| Memory after 1,500 reads of 20 leagues         | 594 MB | 509 MB      |

- **Up to date:** 60 results saved on one server and read at once on the other: none out of date.
- **Removal** while 30 saves and 60 reads were under way: 24 saves finished before it, 6 got 404, no
  error 500, no team, stage or match left behind.
- **Still right:** knockout results at the same moment on two servers, the limit of 1,500 matches, broken text.

**Known limits:** saving got slower, by the shared count and by preparing the view. A visitor connected to
another server than the one that removed a tournament learns it within 30 seconds, as with results, unless
Redis is set up. Rendering the HTML page of a very large tournament is as slow as before.

**Not tested:** a real host with its proxy, a database over a network, a pooler, hours of load.

## Changes at the same moment (2026-12-24)

Windows 11, local production build, throwaway databases.

| Check                                     | Result                                                  |
| ----------------------------------------- | ------------------------------------------------------- |
| Lint, formatting, types, production build | Clean                                                   |
| Unit tests                                | 794 passed in 75 files; 4 need PostgreSQL and ran there |
| Server tests, PostgreSQL                  | 285 passed in 32 files                                  |
| Browser tests                             | 111 passed, 3 skipped on purpose                        |
| New tests on the version before           | 51 of 55 failed on PostgreSQL, as they should           |
| Deadlocks counted by PostgreSQL           | 0                                                       |

Pairs of requests to the real API, sent together 25 times each. Wrong means: the tournament ended
differently from doing one after the other, in either order.

| At the same moment                | Before     | After | After, two servers |
| --------------------------------- | ---------- | ----- | ------------------ |
| Last two group results            | 23 wrong   | 0     | 0                  |
| Last two league results           | 24 wrong   | 0     | 0                  |
| Last two results of a Swiss round | 25 wrong   | 0     | 0                  |
| Team added during the start       | 25 wrong   | 0     | 0                  |
| Team removed during the start     | 22 wrong   | 0     | 0                  |
| Two teams added                   | 25 wrong   | 0     | 0                  |
| Format changed during the start   | 2 wrong    | 0     | 0                  |
| Correction and another result     | 25 refused | 0     | 0                  |
| Result and a withdrawal           | 24 refused | 0     | 0                  |

On SQLite the same pairs were right before and after. With 5 connections, a save takes 35 ms (30 before)
and 20 results of one league at once take 0.8 s (0.5 s before).

**Known limits:** a flood of slow changes to one tournament uses up the database connections, as before.
With 8 large schedules at once and 5 connections, another tournament's page took up to 3 s. With 40 at once
and 33 connections, one of the 40 and two other requests failed (eight and one before). SQLite cannot take
20 saves at once: most give up after 5 seconds.

**Not tested:** a database over a network, or a pooler.

## Scheduling, limits and broken text (2026-12-24)

Windows 11, local production build, throwaway databases.

| Check                                     | Result                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| Lint, formatting, types, production build | Clean                                                                     |
| Unit tests                                | 743 passed in 74 files                                                    |
| Server tests, PostgreSQL                  | 230 passed in 31 files                                                    |
| Browser tests                             | 111 passed, 3 skipped on purpose                                          |
| New scheduler against the old one         | The same schedule for 6,000 random tournaments in 5 formats               |
| Server ended while saving a schedule      | Earlier schedule unchanged after the restart, PostgreSQL                  |
| Five largest schedules at once            | All saved in 4.9 s; another visitor waited 28 ms (median), 1.4 s at worst |
| Saving a result, 1,485 matches            | 119 to 145 ms, PostgreSQL                                                 |

Scheduling a league on one court through the API (SQLite). "Visitor" is the slowest home page that
someone else got meanwhile.

| Teams | Matches | Before                  | Visitor before | After  | Visitor after |
| ----- | ------- | ----------------------- | -------------- | ------ | ------------- |
| 16    | 120     | 0.5 s                   | 0.3 s          | 0.09 s | 0.03 s        |
| 32    | 496     | 17.6 s                  | 16.9 s         | 0.25 s | 0.03 s        |
| 40    | 780     | **Failed after 68.5 s** | 68.5 s         | 0.38 s | 0.03 s        |
| 48    | 1,128   | Not tried               |                | 0.56 s | 0.08 s        |
| 55    | 1,485   | Not tried               |                | 0.73 s | 0.10 s        |

**Not tested:** a database over a network, where every match saved costs a round trip.

## Phase 14: last fixes for phones (2026-12-23)

Windows 11, local production build.

| Check                                     | Result                                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Lint, formatting, types, production build | Clean                                                                                                       |
| Unit tests                                | 696 passed in 72 files                                                                                      |
| Browser tests                             | 111 passed, 3 skipped on purpose                                                                            |
| Server tests, PostgreSQL                  | 222 passed in 31 files                                                                                      |
| New browser tests on the version before   | 14 of 15 failed, as they should; the 15th checks a table at 768 px, which was already right for these names |
| Accessibility                             | 13 pages, 4 widths, 2 themes: no violation of WCAG A or AA that axe-core can find                           |
| Reduced motion, layout shift              | No animation while adding teams and saving results; nothing shifts while saving                             |
| Sideways overflow, script errors          | None in 52 page states, 4 widths, 2 themes                                                                  |

**Not tested:** real phones, Safari on a Mac or iPhone, a real screen reader.

## Phase 14: motion upgrade (2026-12-23)

Windows 11, local production build.

| Check                        | Result                                                                                                                                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, formatting, types      | Clean                                                                                                                                                                                                                                         |
| Unit tests                   | 694 passed in 72 files                                                                                                                                                                                                                        |
| Browser tests                | 81 passed, 3 skipped on purpose. 77 in the full run; the other 4 (two new tests, on desktop and phone) failed there, one for a real fault in the theme button, and passed after the fix, together with the redesign, live and match-day tests |
| Server tests, PostgreSQL     | 222 passed in 31 files                                                                                                                                                                                                                        |
| Recordings                   | 9 scenes filmed and looked at frame by frame in the parts that move                                                                                                                                                                           |
| Reduced motion               | No animation running on 5 pages                                                                                                                                                                                                               |
| Sideways overflow            | None while things move: 8 pages, both themes, 320, 375, 768 and 1280 px                                                                                                                                                                       |
| Layout shift                 | 0.01 or less, except two cup pages at 768 px (0.014 and 0.042) where the title just fits its line                                                                                                                                             |
| Phone slowed down four times | Scrolling the home page: 16.7 ms a frame, 95% under 17 ms                                                                                                                                                                                     |
| Theme switch, same phone     | 16.7 ms a frame, one pause of 133 ms at the start                                                                                                                                                                                             |
| Firefox and WebKit           | Home, theme, tabs and a bracket opened without an error; looked at in still pictures only                                                                                                                                                     |

**Not tested:** real phones, Safari on a Mac or iPhone, a real screen reader.

## Phase 14: independent visual review (2026-12-23)

Windows 11, on the final code of the review.

| Check                     | Result                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| Lint, formatting, types   | Clean                                                                                         |
| Unit tests with coverage  | 692 passed in 71 files; 98.53% of lines                                                       |
| Server tests, PostgreSQL  | 222 passed in 31 files                                                                        |
| Browser tests             | 73 passed, 3 skipped on purpose (brackets differ between phone and desktop)                   |
| Pictures                  | 53 pages and states, light and dark, at 320, 375, 768 and 1280 px; none wider than its screen |
| Layout shift, public page | 0.094 before, 0.001 after (375 px, local production build); 0.009 or less on six others       |
| Error page                | Seen with an unreachable database, 375 px light and 1280 px dark                              |

New tests: a dashboard that cannot load, one size control for a double elimination, the address that Share copies,
and the sentence about a loser who goes on.

**Not tested:** a real screen reader, real phones, Safari and Firefox.

## Phase 14: premium redesign (2026-12-23)

Windows 11, on the code of branch `redesign/premium-ui`.

| Check                      | Result                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------- |
| Lint and types             | Clean                                                                                 |
| Unit tests with coverage   | 691 passed in 71 files; 98.53% of lines                                               |
| Server tests on PostgreSQL | 222 passed in 31 files (`npm run test:pg`)                                            |
| Production build           | Passed                                                                                |
| Browser tests              | 68 passed, 2 skipped on purpose; desktop and phone                                    |
| axe-core, WCAG 2 A and AA  | No problem on the pages of `accessibility.spec.ts`, light and dark, desktop and phone |
| Pictures of every page     | 320, 375, 768 and 1280 px: nothing wider than the screen, no error on a page          |
| Databases and logo files   | `dev.db`, `e2e.db` and 17 logo files have the same SHA-256 as before the work         |

- The browser tests ran in six groups at the same time, each with its own new database, on one build.
- New tests: the theme and its memory, the dashboard, continuing a draft, bracket zoom, and unit tests for the
  dashboard, the podium, crests and drafts.
- The accessibility check now scrolls to the top first. A button halfway under the sticky header was measured
  as half a button.
- At 320 and 768 px only one theme was photographed.

**Not tested:** a real screen reader, real phones, Safari and Firefox.

## Phase 13: preparing a free deployment (2026-12-22)

| Check                                                   | Where                               | Result                                                                                     |
| ------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| Lint, types, unit tests                                 | Windows, Node 24                    | Clean; 681 passed in 70 files                                                              |
| Browser tests, production build                         | Windows, Node 24, own database file | 61 passed, 1 skipped on purpose; includes a new test for hidden tabs, on desktop and phone |
| Server tests on PostgreSQL 17                           | Linux, Node 24                      | 222 passed in 31 files                                                                     |
| `npm run build:prod` on an empty database               | Linux, Node 24                      | Passed, with all 6 migrations                                                              |
| Through PgBouncer in transaction mode, as Neon's pooler | Linux, PgBouncer 1.24               | All six demos loaded; 200 reads, 20 at a time, all answered                                |
| Only the packaged files, as Vercel ships them           | Linux, Next.js standalone output    | Preview picture: 500 before the fix, 200 after; pages and database fine                    |
| `npm run check:live`                                    | the packaged server                 | All ok except "uses https", as it should be on this computer                               |

Measured: one refresh of the 16-player demo takes 23 KB from the database and 7 ms of processor time.

**Not tested:** real Vercel and Neon accounts, encrypted database connections, several Vercel copies at once.

## Final checks before the push (2026-12-21)

Run on commit `4795828` (long lists refused); afterwards only this report changed.

| Check                                            | Windows, Node 24                      | Linux: Ubuntu 24.04, Node 22.23.3, npm 10.9.9                                        |
| ------------------------------------------------ | ------------------------------------- | ------------------------------------------------------------------------------------ |
| Job `check`: migrations, lint, types, `test:cov` | 681 unit tests passed in 70 files     | Passed: 681 in 70 files; engine 99.91% lines, 96.95% branches; all code 98.81% lines |
| Job `postgres`: `test:pg`                        | Not repeated; 218 passed on `67a5f09` | Passed: 222 in 31 files, migrations on an empty database                             |
| Job `e2e`: production build and browser tests    | 59 passed, 1 skipped on purpose       | 59 passed, 1 skipped on purpose                                                      |

- Linux means a Docker container with a clean checkout, the versions of the last GitHub run and the steps of `ci.yml`.
  It is not a GitHub runner: GitHub's own actions (checkout, setup-node, upload-artifact) were **not run**.
- The first Linux PostgreSQL job stopped in `npm ci` on a dropped connection; it passed when repeated with the npm cache.
- `npm audit`: 14 packages (2 critical, 6 high, 6 moderate). Only zod could be reached by visitors, and `4795828` limits that.

## Phase 12: pre-push audit (2026-12-21)

Run on commit `67a5f09`; afterwards only documents changed.

| Check                            | Command                                                       | Result                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, types, production build    | `npm run lint`, `typecheck`, `build`                          | Clean                                                                                                                                                                        |
| Unit and integration             | `npm run test:cov`                                            | 677 passed in 70 files; engine 99.91% lines, 96.95% branches; all code 98.81% lines                                                                                          |
| Server on PostgreSQL             | `npm run test:pg` (`TEST_PG_PORT=25431`)                      | 218 passed in 31 files; all 6 migrations applied to an empty database. The hang of Phase 11 is gone: the stuck processes ended without a restart. Why they hung is not known |
| Browser, SQLite production build | `npm run test:e2e`                                            | 59 passed, 1 skipped on purpose                                                                                                                                              |
| Fresh clone of `431d625`         | the steps of `ci.yml`, plus `build`                           | All passed, on Windows with Node 24. GitHub uses Linux with Node 22, run later, see above. The PostgreSQL job was not run in the clone                                       |
| Migration                        | `prisma migrate status` on a copy of the development database | Up to date; the original file unchanged                                                                                                                                      |
| Source links                     | 84 links opened by a script                                   | 79 answer, 4 refuse scripts (403), 1 is gone (404): see [BLOCKERS](../BLOCKERS.md)                                                                                           |

Saved templates live in the browser, so PostgreSQL has no part in them; the browser tests cover them.

## Phase 11: accuracy, audit and first trial (2026-12-21)

Run on commit `75edc96`; afterwards only this report changed.

| Check                            | Command                                                       | Result                                                                                                                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, types, production build    | `npm run lint`, `typecheck`, `build`                          | Clean                                                                                                                                                                                                                                                    |
| Unit and integration             | `npm run test:cov`                                            | 677 passed in 70 files; engine 99.91% lines, 96.95% branches; all code 98.81% lines                                                                                                                                                                      |
| Server on PostgreSQL             | `npm run test:pg`                                             | **Not completed.** The embedded PostgreSQL hung while starting, twice, on a fresh data folder and port the second time; the stuck process cannot be stopped without a restart of Windows. Last result: 218 passed in Phase 10. Phase 11 has no migration |
| Browser, SQLite production build | `npm run test:e2e`                                            | 59 passed, 1 skipped on purpose (the phone bracket has no desktop version)                                                                                                                                                                               |
| Accessibility                    | part of `test:e2e`                                            | No axe-core violations, light and dark, desktop and phone; now also on an approximated competition                                                                                                                                                       |
| Phones, by hand                  | 375 px in the browser                                         | Library, competition pages, import, designer, admin (every section), result entry, standings, bracket, history: no sideways scrolling, no control under 24 px                                                                                            |
| Formats                          | `npm test`                                                    | All 53 against the engine; the six corrected ones by matches per team; every one has a fidelity label and at least one listed difference                                                                                                                 |
| Logo                             | `npm test`, `test:e2e`, SHA-256                               | Original and the three supplied files unchanged                                                                                                                                                                                                          |
| Migration                        | `prisma migrate status` on a copy of the development database | Up to date, nothing to apply; all 12 tournaments load with the new code; the original file unchanged                                                                                                                                                     |
| Admin link replacement           | `test:e2e` (device access)                                    | Old links stop on every device                                                                                                                                                                                                                           |
| Dependencies                     | `npm audit`                                                   | 14 advisories, as before                                                                                                                                                                                                                                 |
| GitHub Actions, live hosting     |                                                               | **Not run**: nothing was pushed                                                                                                                                                                                                                          |

- Found by the browser tests and fixed: a test pressed "Save" by a name that now also matched "Save as my template".
- Walkthrough by hand on a throwaway database: IPL for 6 teams, created, played (one result through the
  screen, the rest through the API), standings, page play-offs, history, finished, saved as a template, used again.

Not tested: real phones, screen readers, real beginners, live Redis, PostgreSQL on the final code.

## Phase 10: logo and real competitions (2026-12-21)

Run on commit `be0778f`; afterwards only documents and pictures changed.

| Check                            | Command                                                       | Result                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Lint, types, production build    | `npm run lint`, `typecheck`, `build`                          | Clean                                                                                                                       |
| Unit and integration             | `npm run test:cov`                                            | 666 passed in 70 files; engine 99.91% lines, 96.91% branches; all code 98.8% lines                                          |
| Server on PostgreSQL 17          | `npm run test:pg` (`TEST_PG_PORT=25431`)                      | 218 passed                                                                                                                  |
| Browser, SQLite production build | `npm run test:e2e`                                            | 59 passed, 1 skipped on purpose (the phone bracket has no desktop version)                                                  |
| Accessibility                    | part of `test:e2e`                                            | No axe-core violations, now also on the library, a competition and the import steps                                         |
| Logo                             | `npm test` and `test:e2e`                                     | Original unchanged byte for byte; right file in the header and on the landing page; no broken file; layout shift below 0.05 |
| Migration                        | `prisma migrate deploy` on a copy of the development database | Nothing to migrate; all rows identical; integrity check ok                                                                  |
| Dependencies                     | `npm audit`                                                   | 14 packages, as before                                                                                                      |
| GitHub Actions, live hosting     |                                                               | **Not run**: nothing was pushed                                                                                             |

- In the browser, imported from the library and played to a champion: The Hundred, the Premier League (changed to
  6 teams and 2 points for a win) and the T20 World Cup with its three stages.
- The unit tests check every one of the 53 formats against the engine at its real size and at the smallest and
  largest size offered.
- Found by the browser tests and fixed: searching "premier league" put the Indian Premier League first; two
  controls were too small to press on a phone; a hint was announced to screen readers as a status message.
- `E2E_DB=other.db npm run test:e2e` uses another database file, so an earlier one stays as it is.

Not tested: real phones, screen readers, real beginners, live Redis.

## Phase 9: release quality (2026-12-20)

Run on commit `c3c8aec`; afterwards only documents, the demo animation and the script that records it changed.

| Check                               | Command                                  | Result                                                                                                 |
| ----------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Lint, types, production build       | `npm run lint`, `typecheck`, `build`     | Clean                                                                                                  |
| Unit and integration                | `npm run test:cov`                       | 576 passed; engine 99.91% lines, 96.9% branches; all code 98.53% lines                                 |
| Server on PostgreSQL 17             | `npm run test:pg` (`TEST_PG_PORT=25431`) | 212 passed                                                                                             |
| Browser, SQLite production build    | `npm run test:e2e`                       | 45 passed, 1 skipped on purpose (the phone bracket has no desktop version)                             |
| Accessibility                       | part of `test:e2e`                       | No axe-core violations on the pages it visits, light and dark, desktop and phone                       |
| Admin link replacement              | part of `test:e2e` and `npm test`        | Old code refused, new one accepted                                                                     |
| Migration of a filled PostgreSQL 17 | one-off script                           | 12 tournaments, 92 teams, 211 matches identical; schema matches exactly                                |
| Backup and restore                  | `pg_dump`, `pg_restore` 18               | Data identical                                                                                         |
| Dependencies                        | `npm audit`                              | 14 packages, 7 in the site itself; see [PRODUCTION_READINESS](../PRODUCTION_READINESS.md#dependencies) |
| GitHub Actions, live hosting        |                                          | **Not run**: nothing was pushed                                                                        |

- The first browser run on this commit started no tests: the test server stopped responding while preparing its
  database, and Playwright gave up after 5 minutes. The cause was not found. Run again unchanged, all passed.
- The migration and backup checks ran earlier in this phase. The schema did not change afterwards.
- Found by the browser tests and fixed: the withdrawal dialog no longer said that results stay; round headings were
  too small to press on a phone; the history left out the reason for a points deduction.

Not tested: real phones, screen readers, real beginners, many viewers at once, live Redis.

## Phase 8 completion (2026-12-20)

| Check                            | Command                                  | Result                                                                |
| -------------------------------- | ---------------------------------------- | --------------------------------------------------------------------- |
| Lint, types, production build    | `npm run lint`, `typecheck`, `build`     | Clean                                                                 |
| Unit and integration             | `npm run test:cov`                       | 483 passed; engine 99.9% lines, 96.99% branches; all code 98.6% lines |
| Server on PostgreSQL 17          | `npm run test:pg` (`TEST_PG_PORT=25431`) | 189 passed                                                            |
| Browser, SQLite production build | `npm run test:e2e`                       | 38 of 38 (19 scenarios, desktop and emulated Pixel 7)                 |
| Accessibility                    | part of `test:e2e`                       | No axe-core violations on the pages it visits, light and dark         |
| Admin link replacement           | part of `test:e2e` and `npm test`        | Old code refused, new one accepted                                    |
| Migration on a copy of real data | one-off script                           | 349 rows identical; every team "not withdrawn"; integrity check ok    |
| Random custom formats            | `FUZZ` run by hand                       | 3,000 designs played to one champion (154 s)                          |
| Oversized request                | one-off script, then a test              | Before: 2 MB body, 1,000,000 problems, 814 MB. Now refused at 100 KB  |
| GitHub Actions, live hosting     |                                          | **Not run**: nothing was pushed                                       |

Not tested: real phones, screen readers, real beginners, many viewers at once, live Redis. The upgrade
of a PostgreSQL database that already holds data was not tried, only all migrations on an empty one.

## Podium transformation (2026-12-20)

| Check                            | Command                                  | Result                                                |
| -------------------------------- | ---------------------------------------- | ----------------------------------------------------- |
| Lint, types                      | `npm run lint`, `npm run typecheck`      | Clean                                                 |
| Unit and integration             | `npm run test:cov`                       | 435 passed; engine 99.94% lines, 96.29% branches      |
| Server on PostgreSQL 17          | `npm run test:pg` (`TEST_PG_PORT=25431`) | 160 passed                                            |
| Browser, SQLite production build | `npm run test:e2e`                       | 34 of 34 (17 scenarios, desktop and emulated Pixel 7) |
| GitHub Actions, live hosting     |                                          | **Not run**: nothing was pushed                       |

Found by the new browser tests and fixed: adding a stage after a two-team final crashed the designer;
format choices could not be clicked reliably; the admin page was too wide on a phone before the start.

Not tested: real phones, screen readers.

## Milestone 9: visual inspection (2026-12-20)

| Check                                 | Command                                  | Result                                                     |
| ------------------------------------- | ---------------------------------------- | ---------------------------------------------------------- |
| Lint, types                           | `npm run lint`, `npm run typecheck`      | Clean                                                      |
| Unit and integration                  | `npm run test:cov`                       | 317 passed in 44 files; engine 99.9% lines, 96.3% branches |
| Server on PostgreSQL 17               | `npm run test:pg` (`TEST_PG_PORT=25431`) | 136 passed                                                 |
| Browser, SQLite production build      | `npm run test:e2e`                       | 26 of 26 (13 scenarios, desktop and emulated Pixel 7)      |
| Abuse attempts over HTTP              | one-off script                           | See [INSPECTION](INSPECTION.md)                            |
| Admin code in browser history         | one-off script, Chromium                 | Address bar clean, **history keeps the opened link**       |
| Browser on PostgreSQL, GitHub Actions |                                          | **Not run** on this milestone                              |

Changed on purpose: the messages after clearing and renaming are longer, and the reset dialog shows
scores, so three browser assertions were updated. Tests that clear a result now send a version.

On Windows, stop the app before `npm run test:pg`: it locks a file the tests must replace.

## Milestone 8: match day (2026-12-20)

| Check                                     | Command                                  | Result                                                            |
| ----------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| Lint, types                               | `npm run lint`, `npm run typecheck`      | Clean                                                             |
| Unit and integration                      | `npm run test:cov`                       | 316 passed in 44 files                                            |
| Coverage                                  | same                                     | Engine 99.9% lines, 96.3% branches. All measured code 97.6% lines |
| Server on PostgreSQL 17                   | `npm run test:pg` (`TEST_PG_PORT=25431`) | 135 passed                                                        |
| Browser, SQLite production build          | `npm run test:e2e`                       | 16 of 16 (8 scenarios, desktop and emulated Pixel 7)              |
| Browser, PostgreSQL production build      | one-off script, same tests               | 16 of 16                                                          |
| Backup, restore, admin-link replacement   | one-off script                           | Data identical; old link 401, new link accepted                   |
| Database missing                          | one-off check                            | Page: error screen with retry. API: generic 500                   |
| Sideways overflow on 8 screens, two sizes | one-off check                            | None                                                              |
| GitHub Actions                            |                                          | **Not run** on these commits: not pushed                          |

**New tests, each seen failing first:** clearing a result (6), renaming (2), their API routes (2), and
draws in Swiss. Then two browser scenarios: fixing a wrong result and name, and a Swiss draw.

**Not tested:** real phones, screen readers, many viewers at once, live Redis, live hosting.

**Good to know:** Windows may reserve the default port of `test:pg`. If it fails at once, run
`$env:TEST_PG_PORT=25431; npm run test:pg` in PowerShell.

## Deployment preparation (2026-12-20)

306 unit and integration, 125 PostgreSQL, 12 of 12 browser. One engine test timed out three times in
a row under coverage: 4.1 s on unchanged code against a 5 s limit. The limit is now 20 s, with the
same assertions.
