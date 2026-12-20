# Test report

Results actually observed, newest first. Machine: Windows 11, Node 24.19. Nothing here ran on a live
Vercel or Neon account.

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
