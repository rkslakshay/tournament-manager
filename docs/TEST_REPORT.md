# Test report

Results actually observed, newest first. Machine: Windows 11, Node 24.19. Nothing here ran on a live
Vercel or Neon account.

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
