# Progress Log

## 2026-12-30: The first deployment as one session

- **[FIRST_DEPLOYMENT.md](FIRST_DEPLOYMENT.md):** 16 steps with what is done by whom, when a step is finished and what to do if not.
- **A safer order.** The guide gave Vercel the secrets before anybody had seen whether merges stay offline. Now it is connected without any, a merge is
  tried, the whole site is locked (free on Vercel's Hobby plan), and only then come the database and the secrets.
- **`check:live` can look into a locked site,** with Vercel's bypass secret, and fails when strangers get in.
- [Pull request 3](https://github.com/rkslakshay/tournament-manager/pull/3) is merged (`837bc03`). Both rehearsals repeated on it ([report](TEST_REPORT.md)). No new dependency, no migration, not deployed.

## 2026-12-30: Merged, and a hand on the release

- **[Pull request 2](https://github.com/rkslakshay/tournament-manager/pull/2) is merged** (`23814b9`); all jobs are green on `main`.
- **A merge no longer goes live by itself.** `vercel.json` turns automatic deployments off; each release is started by hand
  ([how](DEPLOYMENT.md#a-release)). Before, connecting Vercel would have put every merge online and migrated the live database.
- **A forgotten `CREATE_CODE` is noticed,** in the log at the start and by `check:live`. Until now both were silent, and the site open to everybody.
- **The deployment rehearsed again** on PostgreSQL 18 with the merged code ([report](TEST_REPORT.md)).
- [PILOT.md](PILOT.md): what to do when Podium fails in the middle of an event. No new dependency, no migration, not deployed.

## 2026-12-30: On GitHub

- **[Pull request 2](https://github.com/rkslakshay/tournament-manager/pull/2)** is open. Not merged, not deployed.
- **GitHub's checks found a fault** that this computer hid: with SQLite, many changes at once could block each other for 5 seconds. Repaired ([report](TEST_REPORT.md)); all four jobs are green.
- No new dependency, no migration.

## 2026-12-30: Ready to be published, once the owner says so

- **[RELEASE.md](RELEASE.md):** what is ready and what is not, two gates, settings, ways back, and the pull request ready to use.
- **[PILOT.md](PILOT.md):** who can take part, an invitation and instructions to copy, support, data, incidents, and when to stop. Moved out of COMMERCIAL.md.
- **First deployment rehearsed on PostgreSQL 18,** with failures on purpose ([report](TEST_REPORT.md)). No fault of the app; four of the guide, corrected:
  the invite code was set only after the site was public, an interrupted migration got the wrong advice, the database setting left no margin
  when Neon falls asleep, and some counts were old.
- **Hosts read again,** with two that are new: [comparison](COMMERCIAL.md#3-hosting-at-0). Vercel Hobby with Neon Free stays the choice for the pilot.
- Only documents changed. No new dependency, no migration. Not pushed, not merged, not deployed.

## 2026-12-29: The hosting build proven here, and ways back in

- **`build:prod`** runs through against PostgreSQL 17 in a fresh copy, and all workflows work on the result ([report](TEST_REPORT.md)). Vercel and Neon themselves are still untried.
- **A lost admin link** is no longer the end: organizers mail it to themselves with one press, and whoever runs the site can make a new one with `scripts/new-admin-link.mjs`.
- **Fixed:** two kinds of changed backup files, one of which gave a tournament that could not go on.
- **Plan for the trial** with three gates, a script for each day, support, deletion and incidents: [COMMERCIAL.md](COMMERCIAL.md#three-gates).
- No new dependency, no new migration. Not pushed, not merged, not deployed.

## 2026-12-27: Ready for invited clubs

- **Helpers** get links of their own as scorekeeper or co-organizer. The owner stops each one alone, and the history names who made a change. Every admin route is for the owner unless it names a lower role; a test goes through all 24 with each role.
- **Teams sign up** on the public page once the organizer opens it. Nothing is public before the organizer accepts.
- **Backup file:** download, restore as a new tournament, or start again with the same teams. Six formats were saved half way, restored and played to the same end.
- **For the operator:** `CREATE_CODE`, `OPERATOR_NAME`, `OPERATOR_CONTACT`, `/api/health`, a check of the settings at the start, `scripts/takedown.mjs`.
- **One migration,** `20261227090000_helpers_and_sign_ups`: it only adds. Tried on a copy of the development database, where every row stayed. `prisma/dev.db` itself was not migrated, so this branch needs a [migrated copy](DEPLOYMENT.md#sqlite-migrate-a-copy-then-swap) before it runs with it.
- **Plan** for a commercial product, with prices and rules of hosts read today: [COMMERCIAL.md](COMMERCIAL.md).
- No new dependency. Not pushed, not merged, not deployed.

## 2026-12-26: Preparing the pull request

- **Looked through** everything that differs from `main`, and the whole history, for secrets, databases and private files: none found.
- **Documents:** the README says at the top how far Podium is tested, and that Safari and real phones are not; the deployment guide no longer tells you to push to `main` directly.
- **Tests:** all checks and browsers again in a fresh copy. One test at iPhone size failed once and then passed 70 times in a row; the cause is not proven ([TEST_REPORT.md](TEST_REPORT.md)).
- **One unit test measured the computer:** the reading limit was tested with 3,001 whole requests and ran out of its 30 s on a slow computer. It counts them without the work around it now, and is as strict.
- No change of the app, no new dependency, no migration. Not pushed, not merged to `main`, not deployed.

## 2026-12-26: Hardening the release candidate

- **An old admin link could outlive its replacement:** the code was checked when a request arrived, not when its change was made. A request let in just before was still saved, also one that makes a new link. Every change now checks the code in the statement it starts with. A test goes through all 15 requests that change a tournament (14 failed before) and fails if a new one is forgotten.
- **The organizer page** could show the state from before a save when an older answer came late, and called a result "not saved" when only the answer was lost. It now asks the server after every failure and says that there was no answer. Both new tests failed before.
- **Browser tests:** pages that a test left open went on running behind all later ones and are closed now. The clipboard is out of reach in more ways, and a test checks that.
- **GitHub CI,** not yet run there: SQLite migrations against the schema, a job for weak packages, no hidden second tries.
- **WebKit** passes in one piece. Why it did not before: [TEST_REPORT.md](TEST_REPORT.md).
- No new dependency, no migration. Not pushed, not merged to `main`, not deployed.

## 2026-12-25: A last look before publishing

- **Clipboard:** no browser test can reach the clipboard of the computer any more, in any browser. How one did, and what the tests no longer show: [TEST_REPORT.md](TEST_REPORT.md).
- **Older score after a newer one:** when two results were saved within moments and the first answer was held up on the way, a page went back to the older score, for up to 30 seconds. Such an answer is ignored now. The new test failed before in three browsers.
- **Documents:** what GitHub CI does not check; a change already in line when the admin link is replaced is still saved; "ready for a trial" now says on what that rests.
- No new dependency, no migration. Not pushed, not merged to `main`, not deployed.

## 2026-12-25: Nothing typed early is lost, and arrow keys for the live matches

- **Typed before the scripts arrive** (15.10): the name of a new tournament was gone as soon as a sport was chosen. It was not only the name: every field on a page made by the server had it, also the search of competitions and the slider on the front page. One hook in the shared fields now reports such text once. Pressing **Next** that early sent the form away with everything in it; it now does nothing until the page is ready.
- **Live now** on a narrow dashboard: an arrow key moves one card. The browser's own few pixels were undone by the snapping, in WebKit always, in Chromium with two matches.
- **Found on the way:** opening an admin link asked the server for the page twice, to clean the address. In 1 of 70 runs on a busy computer, WebKit then built the page anew and a score typed in that moment was gone. The address is cleaned without a request now; 150 runs without a loss.
- **The test of Share** runs in every browser. Playwright can allow reading the clipboard in Chromium only, and WebKit uses the clipboard of the computer, so there the test records what the page hands over.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No new dependency, no migration. Not pushed, not merged to `main`, not deployed.

## 2026-12-25: The finished branches in one place

- **`integration/podium-release-candidate`** joins the work on scheduling, limits, removal, privacy, migrations, policy, log and packages with the new pictures and corrected documents, in two ordinary merges. All 28 commits are kept as they were.
- **Conflicts** were in six documents, none in code or pictures. The newer facts stayed; what only the picture branch had corrected was carried over. Both logs of 2026-12-24 are kept.
- **Found by the whole browser suite, and fixed:** a result saved between making the public page and starting to listen for changes was missed for up to 30 seconds. The page now reads the tournament each time it starts listening: one more small request per visit. A new test failed before and passes now. Hiding a tab also cancels a read that is still waiting.
- **Documents that were no longer true:** test numbers in README, RESUME, INTERVIEW_NOTES and CODE_TOUR; "`npm audit` still reports advisories"; removal "not built"; limits "per IP". The pictures do not show **Remove tournament** and the privacy link, and now say so.
- **Found, not fixed (15.10):** see [ROADMAP.md](ROADMAP.md). Both were there before.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No new dependency, no migration. Not pushed, not merged to `main`, not deployed.

## 2026-12-25: No known vulnerable packages left

- **`npm audit`:** 14 packages before, 0 now. Four steps, each tested alone: Vitest 4.1.12, zod 4.6.7, `postcss` 8.5.35 inside Next.js, `effect` 3.22.6 and `deepmerge-ts` 8.0.2 inside Prisma ([PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md)). No new package of our own.
- **Found:** what `npm audit fix --force` offers for Prisma is version 8, another program without a matching client. It would have broken the app. The plan of this morning named it too and is corrected.
- **zod 4 compared with zod 3** on 31,526 right and wrong inputs: nothing that was refused is accepted now, and all accepted data is the same to the letter.
- **Refused now, accepted before:** a start time without seconds (`09:00Z`), with an offset without colon (`+0200`) or with one that does not exist (`+25:00`), and version numbers above 9007199254740991. Podium's own pages send none of these.
- **Wording:** the library's own texts in `details` of an API error are different. No page shows them; our own messages are the same.
- **zod 4 tries `eval` for speed,** which our policy refuses. It is switched off, and the browser tests now also see a refusal that a library hides.
- **Coverage** is counted differently by Vitest 4 (branches from the syntax tree), so the percentages moved without a change in tests or engine.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No migration. Not pushed, not deployed.

## 2026-12-25: A policy for scripts, a log without names, and checks before a release

- **Content-Security-Policy** on every page, enforced: strict with a nonce on `/t/…`, the admin page, `/dashboard` and `/new`; looser on pages made at build time ([SECURITY.md](SECURITY.md#content-security-policy)). `/dashboard` is now made for each request, and can no longer be framed by another site.
- **Log:** one line of JSON for each problem, without the message, names or codes ([DEPLOYMENT.md](DEPLOYMENT.md#watching-the-site)). Reached limits and changes that did not get their turn were not logged at all before.
- **Found:** `npm run test:pg` ended with code 0 when PostgreSQL did not start, so CI would have been green without one test. It now fails and says why.
- **Before a release:** migrations are compared with the schema on PostgreSQL; a unit test refuses migrations that lose data until a person lists them; CI may only read the repository and stops after 30 minutes. `main` is **not** protected on GitHub: the owner has to set that ([DEPLOYMENT.md](DEPLOYMENT.md#before-every-release)).
- **Backups:** the guide asks for a second copy on another drive. Nothing is automatic.
- **Dependencies:** nothing upgraded; a plan is in [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md).
- **Tests:** every browser test now also fails when the policy refuses something. Changed on purpose: the expected header in `phase9.spec.ts`, the log line in `pubsub-contract.test.ts`, and axe is run through the debugger because the policy refuses it as a script of the page.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No new dependency, no migration. Not pushed, not deployed.

## 2026-12-25: A safe way to migrate and to recover

- **Found:** the guide told people to migrate a local database in place. With SQLite a migration that fails halfway keeps its first half. The backup command for the live database always wrote to the same file name, and so replaced the backup before it. The README offered `prisma migrate dev`, which may offer to reset the database, without a warning.
- **Now** there is one runbook, [DEPLOYMENT.md](DEPLOYMENT.md#migrations): checks before, a separate procedure for SQLite (migrate a copy, then swap) and PostgreSQL (rehearse, then deploy), checks after, and recovery. It says what was tried and what was only read.
- **New:** `scripts/check-sqlite.mjs` reads a SQLite file and says whether it is whole and still holds every row of an earlier one. It changes nothing and needs no dependency.
- **Learned by trying:** the app makes an empty database file when its own is missing, which looks like lost data; `DIRECT_URL` alone decides which PostgreSQL database is migrated.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No change to the app, the schema or the migrations. Not pushed, not deployed.

## 2026-12-24: Limits that hold, faster public pages, removing a tournament, privacy

- **Limits** were kept in the memory of each server and believed whatever address a client claimed, so two servers allowed twice as much and a made-up address allowed everything. Wrong codes also used up the limit of an organizer on the same Wi-Fi. They are now counted in the database, per tournament for organizers, and only addresses added by a known proxy count ([SECURITY.md](SECURITY.md#limits)).
- **Public view:** every read built it again from all matches. A server now keeps it and asks the database only for the `revision` of the tournament, which every change raises ([ARCHITECTURE.md](ARCHITECTURE.md), section 4). A browser that has it already gets an empty 304.
- **Removing a tournament:** on the admin page, by typing its name. It takes its turn like every change and deletes everything that belongs to it. Pages that are open say so.
- **Privacy:** a page that says what is public, stored and removable; a note where names are entered; search engines are asked not to list tournaments.
- **Found on the way:** the picture of a shared link could be kept for a year, also after a rename; a dialog put the focus on its first field instead of Cancel.
- **Tests:** three new files and more cases in others. Preparing a test database may now take 60 seconds: on a busy computer the default of 10 was too short. No expectation was changed for that. One was changed on purpose: the public view is `private, no-cache` instead of `no-store`.
- **Migration** `rate_limit_and_revision`: one column with a default, one table. Local databases need it once ([DEPLOYMENT.md](DEPLOYMENT.md#databases-from-before-24-december-2026)). No new dependency.
- **Open:** a private contact address ([BLOCKERS.md](../BLOCKERS.md)). Results: [TEST_REPORT.md](TEST_REPORT.md). Not pushed, not deployed.

## 2026-12-24: Changes to one tournament, one after the other

- **Found** in the audit and reproduced through the API on PostgreSQL: two results saved at the same moment could leave a knockout round empty, a league unfinished or a Swiss round unpaired, although both answered 200. A team added or removed during the start gave wrong fixtures; two teams added together got the same seed.
- **Reason:** each transaction read the tournament before the other had saved. The version of a match only protects that match.
- **Fixed** in one place, `changeTournament` in `src/server/db.ts`, which every service that changes a tournament now uses ([ARCHITECTURE.md](ARCHITECTURE.md), section 4). A correction and another result at the same moment no longer refuse each other either.
- **New answer:** 503 `BUSY` when a change could not get its turn. Nothing of it is saved.
- **Tests:** `tournament-lock.test.ts`. The test databases now use the app's own transaction limits.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No migration, no new dependency. Not pushed, not deployed.

## 2026-12-24: Safer scheduling, one match limit, refused broken text

- **Scheduling** a 40-team league on one court took 68 seconds, during which the server answered nobody, and then failed: the transaction may last 60 seconds. After every placement the scheduler counted the options of every waiting match again, starting at the first slot, which is long full. It now keeps those counts and changes them. The same league takes 0.4 seconds, the largest one 0.7, and the schedules are the same as before (6,000 random tournaments compared, five fingerprints kept as tests).
- **Failure halfway** leaves the earlier schedule as it was: tested with a failing database call, and by ending the server while it was saving to PostgreSQL.
- **Limit:** 1,500 matches now applies to every format, not only custom ones ([TOURNAMENT_ENGINE.md](TOURNAMENT_ENGINE.md)). The start answers with the number of matches and what to change.
- **Text** with a NUL, half an emoji or another control character gets a clear 400 answer in every field instead of a 500; an address with a NUL gets a 404. Every script, accent and whole emoji still works.
- **`npm run test:pg`** now uses UTF-8 like every host. On Windows it used an encoding that cannot hold most scripts, and no test had noticed.
- **New:** `npm run bench` (Vitest's own, no dependency), kept apart from the tests because times depend on the computer. The timed test with 496 matches is now one with 1,485 on one court.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No database change. Not pushed, not deployed.

## 2026-12-24: Documents checked against the app

- **History:** INSPECTION.md said there is none. It now says what the history keeps, and what it does not: new team names, the schedule, the start, and who made a change.
- **Other statements that were no longer true:** test numbers in README, RESUME, INTERVIEW_NOTES and CODE_TOUR; moving single matches by hand (not possible); archiving and closing a tournament (no button does it); `dangerouslySetInnerHTML` "never" (once, for the fixed theme script); the token after `?` (it is after `#`); missing pages, phone sections and result kinds in DESIGN and ARCHITECTURE; two layout faults in INSPECTION that are gone.
- **Pictures:** the seven that no document linked are linked where the text is about them; none was added to the README.
- Counted or read in the code, not copied from older notes. Texts only: no app, script or picture changed. Not pushed, not deployed.

## 2026-12-24: Pictures of the redesign

- **`docs/demo.gif`** shows the new design and is filmed instead of put together from 11 still pictures: organizer in the light theme, viewer in the dark one, up to the champion. 116 frames, 25.9 s, 953 KB (before: 494,714 bytes). One palette and only the changed pixels of each frame keep it small. The field of the admin link is overwritten before filming; the old mask no longer covered it.
- **`docs/inspection/`**: all 58 pictures and `docs/screenshots/error.png` retaken; 11 MB became 5.6 MB.
- **`docs/screenshots/`**: the other 63 were taken again and compared with the old ones pixel by pixel. 15 showed something else and were replaced: tables on phones, the marked step when creating, messages on phones, a header in the wrong place. The rest differ only in the time of day or the beat of a live mark, and stay.
- **Scripts:** still pictures are taken without motion, from the top of the page, and saved with 256 colours. `INSPECTION.md` lost two statements that the new pictures contradict.
- No app, engine, API or database change. Not pushed, not deployed.

## 2026-12-23: Phase 14, last fixes for phones

- **Found** in the final visual review, by playing a tournament through the real pages with very long names at 320, 375, 768 and 1280 px. The tests had not noticed any of it.
- **Messages** lay over the next match to fill in. They now lie on the bar of sections, which no match can be under, and presses go through a "saved" message. The same words twice are a new message; before, the second one could vanish early.
- **Names** are no longer cut or in the way: whole in the seeding list (the buttons go under the name where there is no room), wrapped in tables so that the points stay in view, and split between words on the podium. Below 361 px a table with draws leaves out P, which is W, D and L together.
- **A name that is too long** is named with its length and the limit. The limit itself did not change.
- **Accessibility:** a hidden word widened the dashboard at 320 px; its totals are a proper list of terms; its live matches can be scrolled with the arrow keys; the size button of a bracket is called what it shows.
- **Tests:** `e2e/small-screens.spec.ts`, two unit tests, and a dashboard with tournaments in the accessibility check. Results: [TEST_REPORT.md](TEST_REPORT.md). No route, database or engine change. Not pushed, not deployed.

## 2026-12-23: Unit tests on a busy computer

- In the check before the push, one unit test (a whole T20 World Cup through the database) failed once with the computer busy. It passed alone and in the next full run. Three full runs at the same time showed the reason: "Test timed out in 5000ms", the default limit of the test runner.
- The limit is now 30 seconds for every unit test. No test or expectation changed, and no app code.

## 2026-12-23: Phase 14, motion audit and upgrade

- **Audit** in the running app, by counting what really starts: most pages had one 320 ms fade. The competitions, template and organizer pages had almost nothing else, filters only changed colour, and scrolling the home page moved things by 20 px. Rows of a table, bracket lines, wizard steps, dialogs and the podium did move, but briefly or without showing where something went.
- **System:** four durations, one step for lists, three curves, a few shared helpers ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)). No new dependency.
- **New:** the hero builds up word by word and its stadium has depth; sections come in when reached; totals count up; the mark of a tab, filter or page glides; tabs and rounds come from their side; teams travel along the bracket line; tables show who climbed; the theme opens from its button; messages leave as they came; saving shows a turning ring; the podium is built before the confetti.
- **Found on the recordings and fixed:** table rows jumped from a wrong place, a dialog lost its words while closing, a heading slid over its own text, two quick presses of the theme button counted as one.
- **Also fixed:** the headline changed its line breaks when its font arrived (older than this work); the moving stadium halved the frame rate of a slowed-down phone, so it stands still there.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No route, API, database or engine change. Not pushed, not deployed.

## 2026-12-23: Phase 14, independent visual review

- **Photographed** every page and state, before and after, in both themes at 320, 375, 768 and 1280 px. Each was looked at in at least one theme and width; a script checked all of them for errors and sideways scrolling.
- **Fixed, worst first:** a dashboard that could not load said "Your first tournament starts here"; the points of a Swiss table were outside the screen at 320 px; a stage could say its loser goes on and is out; a team name fell off the example match on phones; the Share button pushed the page down as it loaded; two parts of the landing page were blank in print and in pictures of the whole page.
- **Improved:** templates show a picture of their stages; live matches have their own row on the dashboard; a double elimination has one size control; floodlights are white, because gold over navy looked olive; dark bands stand out from a dark page; one arrow for everything that folds; less gold on filters and buttons.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No route, API, database or engine change. Not pushed, not deployed.

## 2026-12-23: Phase 14, a new look for every page

- **Design system** in navy and gold: named colours, radii, shadows and movements in `globals.css`, explained in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). It starts with what the audit found.
- **Light and dark** follow the system until somebody chooses. The choice is kept, and no page flashes in the wrong one.
- **New:** an organizer dashboard (`/dashboard`), a menu on phones, bracket zoom, team crests, a podium for the champion, a steps bar before the start, and a draft of an unfinished tournament, kept on the device.
- **Changed:** every page and the shared components. No route, API, database or engine change; no feature removed; no new dependency.
- **Fixed on the way:** the admin page said "You are managing this tournament" to people without the link.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). Local branch `redesign/premium-ui`. Not pushed, not deployed.

## 2026-12-22: Phase 13, preparing a free deployment

- **Plan:** Vercel Hobby and Neon Free stay the choice, after comparing eight providers on their own pages. Steps: [DEPLOYMENT.md](DEPLOYMENT.md).
- **Fixed:** the link preview picture of a tournament would have failed on Vercel. The logo is read from disk, and Next.js did not list it among the files to ship.
- **Fixed:** hidden tabs kept their live connection and could use up the free allowances. They now disconnect and catch up when shown. Streams last 300 s instead of 60 s, so they reconnect less often.
- **Pinned:** Node.js 24 for the site and in CI. New Vercel projects default to Node 26, which is untested here.
- **Added:** `npm run check:live -- <address>`, a read-only check of a deployed site.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). No migration, no new dependency. Not pushed, not deployed.

## 2026-12-21: Phase 12, pre-push audit

- **PostgreSQL** passes again on the final code. **A fresh clone** passes the CI steps locally.
- **Fixed:** the answer that carries a new admin code is sent with `Cache-Control: no-store`; [SECURITY.md](SECURITY.md) said that no page can be framed, which is true only for the create and admin pages.
- **Found:** the Six Nations source link is gone ([BLOCKERS](../BLOCKERS.md)).
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). Not pushed, not deployed.

## 2026-12-21: Phase 11, accuracy, audit and first-trial readiness

- **Audit:** all 53 formats compared with their sources and with what the engine creates, by stage, match count per team, points and table order (`.tmp`, not kept). Six played the wrong number of matches.
- **Engine:** a one-table league can add meetings with some opponents (`extraMeetings`). Test-first, with a property test that no pair meets more than twice.
- **Corrected:** IPL 14 matches each (was 9), The Hundred 8 (was 7), BBL 10, PSL 10, A-League 26, Pro Kabaddi 18. Which opponents come twice is Podium's choice; each page says so.
- **Labels:** evidence ("Official regulations reviewed", "Organizer-published format reviewed", "Partially verified") and, separately, how close Podium plays it ("Same structure", "Close", "Approximation"): 18 / 22 / 13. "Verified" no longer suggests an exact copy. The edition is on the cards, the competition page and in "Based on".
- **Walkthrough** as a first-time organizer, IPL for 6 teams to a champion: the admin page said "No custom modifications" before the start (fixed); a finished tournament could not be saved as a template (fixed). Overs must be typed even though "20" shows in grey: one retry, the message explains it (kept).
- **Phones and keyboard:** every listed screen at 375 px: no sideways scrolling, no control under 24 px. Tab panels took focus without showing it (fixed). Not tested with a real screen reader.
- **Logo:** original and the three user files unchanged (SHA-256). The star above the trophy belongs to the original and stays.
- **Security:** read-only review in [SECURITY.md](SECURITY.md). No code changes needed; risks written down.
- No migration, no new dependency. Not pushed, not deployed.

## 2026-12-21: Phase 10, official logo and real competitions

- **Logo:** the owner's own artwork on every page, icon and link preview. `scripts/brand-assets.mjs` cuts all files out of `public/brand/podium-original.webp`, a byte-identical copy of the upload. There is no SVG: the artwork is a picture with shading, and tracing it would change it.
- **Real competitions:** 53 formats in `src/lib/competitions/`, 22 verified in full and 31 in part. Each carries its sources, season, date read, what is missing and what Podium does differently. Search, filters, a page per competition, "Use this format", changes compared with the original, own templates.
- **Server:** a tournament remembers which competition it is based on (in its JSON settings, so there is no migration). The name and season come from the catalogue, never from the request.
- **Research:** 62 entries verified (48 before): 38 from regulations, 24 from organizers. 8 more rest on secondary sources and are not counted. [RESEARCH_CATALOGUE.md](RESEARCH_CATALOGUE.md).
- **Correction:** the message of the commit that added the formats says 48 competitions. The number is 53.
- New dependency: `sharp` (development only), cuts and resizes the logo; nothing already installed can read WebP and write PNG.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). **Pictures:** [VISUAL_CHANGELOG.md](VISUAL_CHANGELOG.md). Not pushed, not deployed.

## 2026-12-20: Phase 9, release quality

- **Engine:** overs and net run rate, bonus points, deductions, divisions and tables across groups, Swiss endings by wins and losses, results left out after a withdrawal, history of changes with their effects. All of it is optional per tournament.
- **Phones:** one admin section at a time; one round of a bracket at a time; the designer as a list of stages; a page per team that can be shared.
- **Security:** headers against framing and content guessing. Review of tokens, limits, backups, migrations and dependencies: [PRODUCTION_READINESS](../PRODUCTION_READINESS.md).
- **Research:** 48 entries verified (30 before): 32 from official regulations, 16 from organizers' own information. [RESEARCH_CATALOGUE.md](RESEARCH_CATALOGUE.md).
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). **Pictures:** [VISUAL_CHANGELOG.md](VISUAL_CHANGELOG.md). **Known limits:** [TOURNAMENT_ENGINE.md](TOURNAMENT_ENGINE.md#not-supported).
- No new dependencies. Not pushed, not deployed.

## 2026-12-20: Phase 8 completion and product review

- **Built:** withdraw a team and let it back in; designer sentences, "Fix" marks and refitting to the real team count; size limit for requests.
- **Audited:** 150 random designs in the normal test run (3,000 once); seven real competitions by match count; a season in each of 16 sports with a restart in the middle; diagram against played matches.
- **Fixed:** replacing who plays in a match left how it was decided; one 2 MB request could use 800 MB of memory; a wrong entry was also reported as a wrong number of teams; the diagram called every team of a plate "stage winner"; crowded buttons when editing team names.
- **Research:** 30 entries verified (17 before), 14 queued with the reason. Method and status: [RESEARCH_CATALOGUE.md](RESEARCH_CATALOGUE.md).
- **Documentation** rewritten for custom formats. Results: [TEST_REPORT.md](TEST_REPORT.md).
- **Known limits:** [TOURNAMENT_ENGINE.md](TOURNAMENT_ENGINE.md#not-supported). The beginner review of the designer was done by Claude in the running app, not by a real beginner.
- Migration `20261221090000_team_withdrawn` adds one column. No new dependencies. Not pushed, not deployed.

## 2026-12-20: Podium transformation, stages D to G

- Designer, sport profiles, results per set or leg, format changes before the start, new landing, admin and public pages. Two new demo tournaments: `demo-premier-t20`, `demo-shuttle-open`.
- Checks: see TEST_REPORT. Limits of the engine: see TOURNAMENT_ENGINE.

## Milestone 9: visual inspection (2026-12-20)

- **Built:** `npm run inspection` (46 screenshots of one tournament from creation to standings); accessibility fixes; "Admin access on this device" (copy the link, remove it); undo details after clearing or renaming.
- **Fixed:** button and text contrast, small phone controls, Enter confirming destructive dialogs, a wrong admin link replacing a good one, clearing without a version, the admin code entering the browser history through "Open admin page".
- **Files:** `device-access.tsx`, `use-admin-token.ts`, `admin-app.tsx`, `results-panel.tsx`, `ui/*`, `api-schemas.ts`; `e2e/accessibility`, `e2e/device-access`, `scripts/capture-inspection.mjs`.
- **Dependency:** `axe-core` (dev only), to check accessibility in the browser tests. ESLint already installed the same version.
- **Findings, pictures, walkthrough:** [INSPECTION.md](INSPECTION.md). **Results:** [TEST_REPORT.md](TEST_REPORT.md).
- **Known limits:** an exposed admin link can only be replaced by hand in the database; browser history keeps an opened admin link; no history of changes.
- Not pushed, not deployed.

## Milestone 8: match day (2026-12-20)

- **Built:** admin filters with court, time and progress; messages that stay in view; clear a result; rename a team at any time; one-team fixtures; "Your tournaments"; error page; example table on the home page.
- **Fixed:** draws in Swiss matches were refused on the admin page (`allowsDraws` ignored SWISS).
- **Files:** `services/results.ts`, `services/teams.ts`, routes `matches/[matchId]/clear` and `teams/[teamId]`; `results-panel`, `admin-app`, `team-names`, `my-tournaments`, `share-button`, `kick-off-time`, `fixtures-list`, `error.tsx`, home page; tests `clear-result`, `teams`, `routes`, `view-model`, `e2e/match-day`.
- **Results:** [TEST_REPORT.md](TEST_REPORT.md). **Screenshots and walkthrough:** [VISUAL_CHANGELOG.md](VISUAL_CHANGELOG.md). **Reasons:** [DECISIONS.md](DECISIONS.md).
- **Known limits:** Swiss rounds after the first have no court or time; a withdrawn team needs one forfeit per match; on a shared computer "Your tournaments" is visible to the next user; opening an admin link with a wrong code replaces the remembered one (fixed in milestone 9).
- This log moved from the project root to `docs/`. No new dependencies.
- Not pushed, not deployed.

## Deployment preparation (2026-12-20)

- Not a feature phase: audit, blocker fixes and guides. New: PRODUCTION_READINESS.md, REAL_TOURNAMENT_TEST.md; rewritten: DEPLOYMENT.md, NEEDS_YOU.md.
- Fixed, each reproduced by a failing test first: transactions aborted after 5 s on a remote database (`src/server/db.ts`; the seed now shares that client); live match times rendered in the server's time zone (`match-card.tsx`, `e2e/timezone.spec.ts`, with the E2E server now in UTC).
- Config: functions pinned to `sin1`; `.gitignore` covers `.env*`; `npm audit fix` without majors (Next 15.5.31).
- The double-elimination idempotence test took 4.1 s of its 5 s limit on the unchanged code and timed out under load; its limit is now 20 s, same assertions.
- Measured: 306 unit/integration tests, 125 server tests on PostgreSQL 17, 12/12 E2E, engine 99.9% lines / 96.3% branches. CI was green on `443fbf5`; these changes have not run in CI yet.
- Windows can reserve port 54329; `npm run test:pg` then fails to start. Set `TEST_PG_PORT` (25431 worked).
- Assumption: Singapore is the closest region shared by Neon and Vercel for an organizer in India.
- Still not deployed: needs the owner's Neon and Vercel accounts.

## Phase 7 final summary (2026-10-22)

**Tasks completed (19 of 20):**

- **7A verification:**
  - 7.1 clean-clone verification;
  - 7.2 secrets audit (`.gitignore` hardened);
  - 7.3 engine edge-case review (2 bugs fixed).
- **7B gaps:**
  - 7.4 PostgreSQL verified for real (embedded-postgres; all server tests pass on PostgreSQL 17, also in CI);
  - 7.5 forfeit / walkover;
  - 7.6 extra time / penalties.
- **7C stretch:**
  - 7.7 Swiss system (with demo);
  - 7.8 pub/sub adapter: in-memory plus Redis;
  - 7.9 CSV export.
- **7D presentation:**
  - 7.10 8 generated screenshots;
  - 7.11 demo GIF;
  - 7.12 README rewrite.
- **7E publishing:**
  - 7.13 tooling check;
  - 7.14 published to GitHub;
  - 7.16 NEEDS_YOU.md.
- **7F preparation:**
  - 7.17 CODE_TOUR;
  - 7.18 30-question INTERVIEW_NOTES;
  - 7.19 RESUME;
  - 7.20 STUDY_GUIDE (every exercise verified by mutation).

**Skipped:**

- **7.15 deploy.** The Vercel CLI is logged out and no Postgres connection string exists; credentials are never invented. Steps are in NEEDS_YOU.md.
- **User accounts (optional).** Skipped: deployment is still pending, and accounts need product decisions (identity provider, recovery) that should be yours.

**Verified numbers (final code, measured last):**

- **305** unit and integration tests in 42 files, all passing.
- **10/10** Playwright runs (5 scenarios × desktop and mobile).
- **Engine coverage: 99.9% of lines, 96.3% of branches** (145 engine tests); all code 97.6% lines.
- **124/124** server tests on real PostgreSQL 17.
- GitHub Actions: the last _completed_ run (`4970727`) passed all three jobs (`check`, `e2e`, `postgres`). One earlier run (`4eba749`) failed on the scheduler timeout fixed in `8ddc10c`. The runs that include that fix (`6ab576e`, `341db2a`) were still in progress at hand-off; check them on the repository's Actions tab.

**Bugs found and fixed during Phase 7:**

1. Bracket generators accepted duplicate team ids (a bracket could contain one team twice).
2. Equal seeds made brackets depend on input order (non-deterministic engine output).
3. A Swiss match in the last round was labelled "Final" (knockout labelling applied to Swiss).
4. Standings tables wrapped team names; a lone table used half the width.
5. A public page opened before the start stayed on "Fixtures" after the tournament went live.
6. The demo GIF showed an admin token (from a throwaway local database); now masked.
7. **The scheduler was quadratic in its slot budget**: a 32-team league took 117 s; now under 1 s. GitHub CI caught it as a timeout.
8. The `.gitignore` directory patterns only matched once the directories existed.
9. Two documentation inaccuracies found by fact-checking: "over 150" engine tests (it was 144), and a concurrency claim that the `WHERE version` guard alone stops the SQLite race (it's the `expectedVersion` check). Both corrected.

**GitHub:** https://github.com/rkslakshay/tournament-manager (public; description and 10 topics).
**Deployed:** no.

**NEEDS_YOU.md in brief:**

1. Create a Neon database (pooled and direct URLs).
2. Optionally create Upstash Redis (`REDIS_URL`) for instant cross-instance updates.
3. `npx vercel login`, `link`, `env add` (DATABASE_URL, DIRECT_URL, REDIS_URL), `deploy --prod`.
4. Set `NEXT_PUBLIC_SITE_URL`, redeploy, and seed the demos with the given PowerShell one-liner.
5. Put the live URL at the top of the README.

**Known limitations (also in README and INTERVIEW_NOTES):**

- Redis adapter tested only with `ioredis-mock`.
- In-memory rate limiter.
- Monrad (not FIDE Dutch) Swiss.
- Greedy scheduler.
- No accounts.
- Build-tool `npm audit` advisories that need Next 16.

**Exact next step:** follow NEEDS_YOU.md step 1 (create the Neon database), then steps 3–5 to deploy. After that, run `npx vercel env add REDIS_URL production` with a live Redis and confirm two browser windows on the deployed site update instantly. That is the one claim still verified only against a mock.

## Final summary (2026-10-21, autonomous run)

**Phases completed:** 0, 1, 2, 3, 4, 5 and 6. Every roadmap task is checked off, and every gate (0–6) was verified. Stretch tasks were not started.

**Tests:** 230 unit and integration tests (Vitest), plus 8 Playwright E2E runs (4 scenarios × desktop and mobile), all passing. Lint and typecheck are clean.
**Engine coverage:** 100% statements, lines and functions; 97.1% branches (CI enforces 90%).

**Gate 6 check:** a fresh `git clone`, following only the README steps (`npm install`, `cp .env.example .env`, `npm run db:migrate`, `npm run db:seed`, `npm run dev`), served `/`, `/new`, all three demo pages and the API with HTTP 200. Tests, lint, typecheck and coverage also passed in the clone.

**Assumptions made** (details in the task entries below):

1. New tournaments start in REGISTRATION. DRAFT stays in the state machine but is unused because the wizard sets the format up front.
2. `generateRoundRobin` returns `{ fixtures, byes, rounds }` rather than `Fixture[]`, because byes must be recorded.
3. Head-to-head compares mini-table points, then mini goal difference, then mini goals scored (UEFA-style), re-applied recursively.
4. Byes need no extra column. A FINISHED match with one team and no score is a bye; with no teams it is "not needed". The loser of a bye is a bye.
5. Draws are rejected in knockout stages (no extra-time or penalty fields).
6. The third-place match is silently skipped when there are no semi-finals (2 teams).
7. Generators return raw brackets, and the services always run `propagate`, so participants are resolved in one place only.
8. Stage and match ids are prefixed with the tournament id for global uniqueness. The internal id is therefore indirectly visible in public match ids; it is not a secret.
9. `editResult` shares `recordResult`'s implementation, so record and edit cannot drift apart.
10. Hand-written shadcn-style components instead of the shadcn CLI and Radix (fewer dependencies).
11. Admin links use `?token=`, as in TECHSTACK. The page moves the token to localStorage and strips it from the URL.
12. Added one route beyond DESIGN's list, `PUT /matches/:id/status`, because task 5.3 needs a way to mark matches live. Also added a scheduling UI (DESIGN organizer step 6) on top of the existing endpoint.
13. E2E runs against an isolated production build (own DB file, port and `distDir`).
14. On serverless hosting, live updates are bounded rather than instant: streams recycle every 60 s and clients re-sync every 30 s, until Redis pub/sub (S.2) is added.

**Needs your attention** (see BLOCKERS.md):

- **Task 2.3 (product decision):** a dedicated "forfeit a team" action is not built. Walkovers can be entered as normal results.
- **Task 6.2 (verification):** the PostgreSQL path (generated schema plus offline migration) passes `prisma validate`, but no live Postgres server was available here. Run the steps in BLOCKERS.md once against Neon.
- **Not done (needs your accounts):** the Vercel and Neon deployment itself, real screenshots for the README, and adding the live demo link. `docs/DEPLOYMENT.md` has the checklist.

**Exact next step to resume:** follow `docs/DEPLOYMENT.md` to deploy (or verify Postgres per BLOCKERS.md). Then start Stretch task **S.1 Swiss system pairing** in `docs/ROADMAP.md`: add `src/engine/swiss.ts` test-first, alongside the other generators.

Append newest entries at the top. Format:

```
## YYYY-MM-DD HH:MM: Task X.Y: short title
- What changed
- Decisions made and why
- Tests added / results
- Dependencies added (with justification)
- Next task
```

## 2026-10-22 05:45: Task 7.20: docs/STUDY_GUIDE.md

- Ten things to explain unaided: circle method, seeding, propagation, double elimination and bye-losers, recursive head-to-head, Swiss backtracking, most-constrained scheduling, the single write path and edit policy, optimistic concurrency, and live updates end to end. Each gives the file to read, the test to run, and a one-line change that makes a named test fail.
- **Every "break it" claim was verified by script:** each mutation was applied, the named test run, the expected failure confirmed, and the file restored with `git checkout`. 9 of 10 held as written.
  - The concurrency one did not: removing the `WHERE version` condition does _not_ fail the tests on SQLite, because writes are serialized and the `expectedVersion` check catches the race.
  - Item 9 was rewritten: the break now targets `assertCurrentVersion` (verified: both concurrency tests fail), and an explicit "then try" step explains why the update condition is defense in depth for PostgreSQL.
- During the first verification run, a Windows console decoding error aborted the script with `round-robin.ts` still mutated. It was restored immediately (`git checkout`), the script fixed to decode output as UTF-8, and re-run cleanly. No mutated code was committed.

## 2026-10-22 05:40: Task 7.19: docs/RESUME.md

- Three resume-bullet styles (concise, technical, impact-focused), a 30-second pitch, a timed 2-minute demo script, and a LinkedIn project paragraph.
- Only verified figures are used: 305 tests, 145 engine tests, engine 99.9% line coverage, 5 formats, and "full integration suite against a real PostgreSQL 17 in CI". The last was checked first: the GitHub Actions `postgres` job passed, alongside `check` and `e2e`.
- No users or traffic are claimed (not deployed).
- Interview answer 16 (concurrency) was corrected for accuracy while cross-checking: on SQLite the `expectedVersion` check is what stops the second simultaneous writer, and the `WHERE version` update condition is defense in depth for PostgreSQL. Also updated every doc that quotes test counts after the scheduler fix (304→305, 144→145).

## 2026-10-22 05:20: Bug fix found by GitHub CI: scheduler was quadratic in the slot budget

- The first CI runs on GitHub passed except one: the scheduler property "schedules everything when there is plenty of room" timed out (more than 5 s) under coverage on the GitHub runner.
- Root cause: every iteration, `scheduleMatches` listed _all_ feasible (slot, venue) options for _every_ ready match. The service passes a generous slot budget (open matches × (rest + 1) + 1). Measured before the fix: 66 matches 79 ms, 190 matches 1.9 s, **a 32-team round robin (496 matches) 117 s**. Organizers would have seen the schedule request hang.
- Fix: options are counted only up to 32 (`OPTIONS_COUNTED`). A match with that many choices is not constrained, and the earliest option is still found first, so the greedy order and every hard constraint are unchanged. Measured after: 14 ms / 93 ms / **976 ms** (about 120× faster for 496 matches).
- Regression test added first, and it failed at about 89 s: "schedules a 32-team round robin (496 matches) quickly", with an explicit 20 s timeout (about 1 s locally, about 3.5 s under coverage) so slow runners don't flake while the old 2-minute behaviour still fails. The previously timing-out property now runs in about 0.3 s.
- 305 tests passing; engine coverage 99.9% lines, 96.3% branches.

## 2026-10-22 04:50: Task 7.18: Interview notes expanded

- `docs/INTERVIEW_NOTES.md` is now 30 questions in six sections (architecture and design, algorithms, state/concurrency/data, real-time and scaling, security, testing and quality), each with a concise answer pointing at code.
- It includes a "Did the tests find real bugs?" answer listing the actual bugs found during Phases 4-7.
- New **Honest limitations** section: not deployed, no load testing, Redis only mock-tested, in-memory rate limiter, Monrad rather than FIDE Dutch Swiss, a greedy scheduler, no accounts or audit log, build-tool audit advisories.
- Assumption: the notes also recommend being open that the project was built with an AI coding assistant under a spec the author directed, and point to CODE_TOUR and STUDY_GUIDE for learning the code. This is the honest framing, and it protects the user in interviews.
- Only verified numbers are quoted (304 tests, 144 engine tests, 10/10 E2E, engine 99.9% lines / 96.3% branches).

## 2026-10-22 04:30: Task 7.17: docs/CODE_TOUR.md

- A beginner-friendly tour of all nine engine areas: round robin, seeding, single elimination, double elimination, groups + knockout, Swiss, standings and tiebreakers, propagation, scheduler. Each covers the problem, the algorithm in plain language, a worked example, the key design decision and its tradeoff, and the files and tests to read. It ends with where the engine meets the services and UI.
- Every worked example was generated by running the real engine (round robin for 4 and 3 teams, 8-slot seeding, a 6-team bracket with byes, the 4-team double-elimination graph, an 8-team snake draft with A1 v B2, a Swiss round 2 where backtracking avoids a rematch, the recursive 4-way tie from `tiebreakers.test.ts`, an edit invalidating a final, and a scheduler run with rest gaps).
- Fact-checked: an initial "over 150 engine tests" was corrected to the measured **144** (13 files, ~2.4 s).

## 2026-10-22 04:05: Task 7.16: NEEDS_YOU.md

- `NEEDS_YOU.md` lists the only remaining manual work, in order, with copy-paste commands: create a Neon database (pooled and direct URLs); optionally Upstash Redis; `vercel login`/`link`/`env add`/`deploy --prod`; set `NEXT_PUBLIC_SITE_URL` and seed the demos (PowerShell one-liner); put the live URL in the README.

## 2026-10-22 04:05: Task 7.15: Deploy: SKIPPED

- Not attempted: `npx vercel whoami` reports "Logged out", and no Postgres connection string exists in the environment. `vercel deploy --temporary` would be possible, but without a database every page would fail, and credentials are never invented. Left unchecked in ROADMAP.md with the reason; the steps are in NEEDS_YOU.md.

## 2026-10-22 03:55: Task 7.14: Published to GitHub

- Secrets audit re-run before pushing:
  - no `.env`/`*.db` tracked or in history;
  - no token, key or credentialed-URL patterns (the only Postgres URL is the test runner's template, with a password generated at runtime for a throwaway local server);
  - no personal data beyond the public GitHub username.
- Found and fixed before publishing: frame 3 of `docs/demo.gif` showed the "Tournament created" panel with an admin link containing a token. The token belonged to a throwaway local database deleted after recording, but no published image should contain one. The recorder now masks that input (Playwright `mask`) and the GIF was re-recorded.
- Created **https://github.com/rkslakshay/tournament-manager** (public) with `gh repo create --source . --push`, added a description, and added topics: nextjs, typescript, tournament, bracket, round-robin, swiss-system, prisma, server-sent-events, property-based-testing, playwright. `main` pushed; history untouched (no force push).

## 2026-10-22 03:40: Task 7.13: Available tooling

- `git remote -v`: no remote configured.
- `gh auth status`: logged in as `rkslakshay` (keyring), scopes `repo`, `workflow`, `gist`, `read:org`. `rkslakshay/tournament-manager` does not exist yet.
- `npx vercel whoami`: **logged out**.
- Docker: not installed.
- Environment: no `DATABASE_URL`/`DIRECT_URL` for Postgres, no Neon, Vercel or Redis variables.
- Consequences: 7.14 (GitHub publish) can proceed. 7.15 (deploy) cannot: it needs a Vercel login and a Postgres connection string, and no credentials will be invented. Logged for NEEDS_YOU.md.

## 2026-10-22 03:30: Task 7.12: README polish

- README rewritten against the final code:
  - one-paragraph pitch and the demo GIF;
  - feature list (five formats, forfeits, extra time and penalties, live status, CSV, scheduler);
  - screenshots and an architecture diagram (now showing the pub/sub hub with optional Redis);
  - a tech stack table, getting started, a testing section and the other scripts;
  - a full API table (result body now with `decidedBy`/`winnerTeamId`, plus the forfeit route);
  - design decisions, an explicit **Known limitations** section and a roadmap.
- Every number in it was measured just before writing: **42 test files, 304 tests; engine 99.9% lines, 96.3% branches; all code 97.6% lines; E2E 10/10.**
- Links to `NEEDS_YOU.md` and `docs/CODE_TOUR.md` are created by 7.16 and 7.17 (checked at the end).

## 2026-10-22 03:10: Task 7.11: Demo GIF

- `npm run demo-gif` (`scripts/record-demo.mjs`) records `docs/demo.gif` (11 frames, 289 KB, 1288×520):
  - An organizer (left) creates "Friday Five-a-side Cup" in the wizard, adds 4 teams, starts it and enters both semi-finals.
  - A viewer (right) has the public page open the whole time and sees teams, the bracket and each result appear without reloading.
  - Each step is a side-by-side frame composited with `pngjs` and encoded with `gifenc`. `-- --frames` also dumps PNG frames to `.tmp/demo-frames/` for review. Embedded at the top of the README.
- Refactor: the seeded production server setup is shared by the screenshot and GIF scripts (`scripts/demo-server.mjs`); admin links stay in memory and are never printed.
- **UX bug found while reviewing the frames, and fixed:** a viewer who opened the public page before the start stayed on "Fixtures" after the tournament went live, because the default tab was decided once at first render, when there were no stages. The page now follows the best default (Standings, else Bracket, else Fixtures) until the viewer picks a tab. Screenshots were regenerated afterwards.
- Dependencies (dev): `gifenc` (small pure-JS GIF encoder; no ffmpeg needed) and `pngjs` (decode and composite Playwright screenshots).
- 304 unit/integration tests; E2E 10/10.

## 2026-10-22 02:30: Task 7.10: Screenshots

- `npm run screenshots` (`scripts/capture-screenshots.mjs`) regenerates `docs/screenshots/*.png` reproducibly:
  - Setup: its own SQLite file, `prisma migrate deploy`, the real seed (admin links parsed in-process, never printed), a production build in `.next-e2e`, `next start` on port 3200.
  - It adds a part-played 8-team double elimination through the public API, since no demo uses that format.
  - Afterwards it kills the server and deletes the database.
- Images (stable names, ~650 KB total): `home`, `standings` (groups, desktop), `bracket` (knockout, desktop), `double-elimination`, `swiss`, `mobile` (Pixel 7), `admin` (result entry), `dark-mode`. The README placeholder table is replaced with all eight.
- **Bugs found by looking at the screenshots, and fixed:**
  1. A Swiss "Live now" card was labelled **"Final"**: `shortMatchLabel` treated SWISS as a knockout, so round 4 of 4 became "Final". Fixed by treating SWISS like the league stages; a regression test was added first and failed before the fix.
  2. Team names wrapped onto two lines in standings tables. The team cell is now `whitespace-nowrap`; the table still scrolls sideways on narrow screens.
  3. A single league table took only half the page width. The two-column layout now applies only with several tables.
  4. The landing page's "Every format" card omitted Swiss.
- 304 tests passing; lint and typecheck clean.

## 2026-10-22 01:45: Task 7.9: CSV export

- `src/lib/csv.ts` (pure):
  - `csvCell`/`toCsv`: RFC 4180 quoting of commas, quotes, line breaks and edge spaces; CRLF line endings.
  - **Formula-injection guard**: text starting with `= + - @`, tab or CR gets an apostrophe prefix (team names are user input). Real numbers like `-2` are untouched.
  - `standingsCsv` (every league table, stage column, Buchholz excluded for a stable header) and `fixturesCsv` (stage, round, match label, teams or their source, scores, status, decided-by, UTC kick-off, venue). Both start with a UTF-8 BOM for Excel.
- UI: "Download standings (CSV)" and "Download fixtures (CSV)" buttons on the public tabs build the file in the browser from the view already loaded. No new endpoint and no extra server load.
- Tests: 6 unit tests, including a property test that any text round-trips through a reference RFC 4180 parser, plus the injection cases. A new Playwright test `e2e/csv.spec.ts` really clicks both buttons and reads the downloaded files (desktop and mobile). **304 unit/integration tests; full E2E suite 10/10.**
- Stretch S.3 checked off; README feature list updated.

## 2026-10-22 01:15: Task 7.8: Multi-instance live updates (pub/sub adapter)

- New `PubSub` interface (`src/server/pubsub.ts`: event types, contract, and the shared `ListenerRegistry` that isolates failing listeners) with two adapters:
  - `createMemoryPubSub` (default, synchronous, as before).
  - `createRedisPubSub(REDIS_URL)` in `src/server/redis-pubsub.ts`: one `SUBSCRIBE tm:events:<slug>` per instance while it has local viewers (unsubscribing when the last one leaves), `PUBLISH` for every event (so local and remote viewers are treated alike), lazy connections, and errors logged rather than thrown. A lost event only delays viewers until their next re-sync.
- `eventHub` picks Redis when `REDIS_URL` is set. Services and the SSE route are unchanged.
- Dependencies:
  - `ioredis` (runtime): the standard Node Redis client with pub/sub support.
  - `ioredis-mock` (dev): no Redis server is available on this machine, and the task allows the mock. Checked first that the mock delivers pub/sub across separate instances.
- Contract suite `pubsub-contract.test.ts`, run with `describe.each` against both adapters: delivery to every subscriber of the slug only, unsubscribe and subscriber counts, isolation from a throwing listener, and the cross-instance rule (Redis delivers across two hub instances standing in for two servers; memory documents that it does not). Plus Redis-specific malformed-message and foreign-channel handling, and adapter selection. 10 tests; **298 passing**; a production build (`next build`) compiles.
- Docs: DEPLOYMENT.md section rewritten, ARCHITECTURE.md §5, `.env.example`. Stretch S.2 checked off.
- About the caveat (honest status): the "up to ~30 s late" note is **kept for deployments without Redis**. With `REDIS_URL` set, cross-instance delivery is immediate, verified against `ioredis-mock` only; a live Redis has not been exercised (listed in NEEDS_YOU).

## 2026-10-22 00:30: Task 7.7: Swiss system

- Engine `src/engine/swiss.ts` (pure, written test-first):
  - `defaultSwissRounds(n)`: ceil(log2 n), capped at n-1.
  - `swissStandings`: a bye counts as a win. Order is points, then **Buchholz** (sum of opponents' points; byes add nothing), then goal difference, goals scored, seed, id.
  - `pairSwissRound`: Monrad-style pairing of neighbours in the current ranking, so teams meet others on similar scores. A depth-first search with backtracking (200k-step budget) avoids every rematch; otherwise it falls back to the fewest rematches and reports them rather than failing. Odd counts give the bye to the lowest-ranked team without one. Home goes to the team with fewer home games.
  - Assumption: Monrad (adjacent pairing) instead of FIDE Dutch top-half-vs-bottom-half pairing. It is simpler to prove correct, still pairs within score groups, and is a recognised Swiss variant. Logged as a known limitation.
- Service integration:
  - New `SWISS` format with optional `swissRounds`. The start service fixes the round count (default as above; more than n-1 is rejected) and plans round 1.
  - `applyResult` pairs the next round in the same transaction when the latest round completes (new `services/swiss-rounds.ts`). New match ids appear in `changedMatchIds`, so live viewers refresh.
  - The tournament completes after the last round. Editing an earlier result recomputes standings but never re-pairs.
- Public view: Swiss standings carry `buchholz`; the table shows a "BH" column (with an `<abbr>` explanation); the champion is the standings leader once completed. Stage title "Swiss standings". Draws are allowed (league rules).
- Wizard: Swiss option with an optional rounds field (empty means automatic). Legs are hidden for Swiss and the review text is correct.
- Demo: fourth seeded tournament `demo-swiss` ("Autumn Rapid Open", 10 players, 4 rounds, 3 played, one game live), linked from the landing page.
- Docs: ARCHITECTURE.md §3.9, README features. Stretch S.1 checked off.
- Tests: `swiss.test.ts` (11, including property tests over 2-24 teams: one game per team per round, no rematch, at most one bye each, deterministic pairing whatever the input order), `swiss-service.test.ts` (5), seed assertions. **288 passing.** `swiss.ts` coverage 99.4% lines, 91% branches; engine overall 99.9% lines, 96.3% branches.

## 2026-10-21 23:20: Task 7.6: Knockout draws via extra time or penalties

- `resultBody` gains optional `decidedBy` (`REGULAR | EXTRA_TIME | PENALTIES`) and `winnerTeamId`. With neither field, behaviour is exactly as before (knockout draws rejected, league draws allowed).
- Rules live in pure `src/lib/result-rules.ts` (`decideResult`), used by both the service and the admin form:
  - League stages: regular time only; a level score is a draw.
  - Knockout: the higher score wins (`REGULAR` or `EXTRA_TIME`). A level score is accepted only as `PENALTIES` with a shoot-out winner who is in the match. A winner that contradicts the score is rejected, as is `PENALTIES` on a non-level score.
  - Assumption: a level knockout score with a winner but no `decidedBy` is read as penalties.
- The engine needed no change: propagation already advances whoever `winnerTeamId` names, including on level scores. The shoot-out score itself is not stored (listed under future improvements).
- UI: knockout result rows get "Decided in" (Regular time / Extra time / Penalties) and, for penalties, a "Shoot-out winner" picker, validated client-side by the same rules. The optimistic view honours the explicit winner. Public match cards show `AET` / `Pens` / `W/O` as `<abbr>` labels.
- Refactor: renamed the view-model helper `isWalkover` to `isAutoDecided` (it means a bye or a not-needed match), so it no longer clashes with real walkovers.
- Docs: DESIGN.md edge case, ARCHITECTURE.md entity and README design decision updated.
- Tests: `knockout-decisions.test.ts` (4 service tests: penalties advance the chosen winner, extra time, every invalid combination, league restrictions), `result-rules.test.ts` (3, including a property test that every accepted knockout result has a playing winner, and the score winner when scores differ), a route test, and an optimistic-winner assertion. **272 tests passing.**
- PostgreSQL re-verified after the schema change: `npm run test:pg` applied both Postgres migrations (`init`, `match_decided_by`) and passed **109 tests**.

## 2026-10-21 22:30: Task 7.5: Forfeit / walkover

- Schema: new nullable `Match.decidedBy` (`REGULAR | WALKOVER`; 7.6 adds extra time and penalties). SQLite migration `*_match_decided_by` via `migrate dev`. The Postgres migration `20261021100000_match_decided_by` was generated offline by diffing the previous generated schema against the new one.
- Config: `walkoverScore { winner, loser }`, default 3-0, validated (winner > loser).
  - Assumption for "or 1-0 by sport": the wizard sets 1-0 for game-scored sports (chess, tennis, table tennis, badminton, squash, esports) and 3-0 otherwise (`defaultWalkoverScore`, tested). The review step shows it.
- Service: `recordResult` and the new `forfeitMatch` now share one `applyResult` core (the same transaction, propagation, edit policy, version checks and events). A forfeit is stored as an ordinary result with `decidedBy: WALKOVER`. Standings, bracket advancement, champion detection and the reset confirmation all work unchanged, and the engine needed no change.
- Correctness detail: the persistence mapper clears `decidedBy` whenever the score is cleared, so propagation-reset matches never keep a stale walkover marker. `decidedBy` is part of change detection.
- Route: `PUT /api/t/:slug/matches/:matchId/forfeit` (admin, zod `forfeitBody { teamId, expectedVersion?, confirmReset? }`). Added to the route inventory, the auth-guard test, the README API table and DESIGN.md.
- UI: a "Forfeit…" button on every playable admin row opens a dialog to pick which team forfeits; it uses the same confirmation flow. Admin rows and public match cards show `W/O` (`<abbr title="Walkover">`).
- Tests (all written before the service): 6 service tests (default 3-0 counted in standings, configured 1-0, bracket propagation, edit policy plus reset clearing `decidedBy`, a regular result replacing a walkover, invalid team/bye/stale version), 2 route tests, a wizard test, and updated config-default and repository round-trip expectations for the new field. **264 tests passing.**
- BLOCKERS 2.3 is marked resolved.

## 2026-10-21 21:40: Task 7.4: PostgreSQL verified for real

- Docker: not installed on this machine (`docker: command not found`), so the second option was used.
- `embedded-postgres@17.10.0-beta.17` (devDependency): ships real PostgreSQL binaries per platform, which makes Postgres testable with no Docker or system install. Only beta versions are published; the binaries are stock PostgreSQL 17.
- `npm run test:pg` (`scripts/test-postgres.mjs`):
  1. Starts a throwaway server on port 54329 with a random password in `.tmp/pg-data`.
  2. Generates the Postgres client.
  3. Runs a real `prisma migrate deploy` of `prisma/postgres/migrations` into an empty database: the migration applied cleanly.
  4. Runs every test under `src/server` with `TEST_POSTGRES_URL` set. `test-db.ts` then gives each test file its own PostgreSQL database built from the production migration SQL, and drops it with `WITH (FORCE)` afterwards.
  5. Always: stops the server, deletes its data, and regenerates the SQLite client.
- Result: **17 files, 96 tests passed on PostgreSQL 17, with no incompatibilities.** The JSONB sources, unique constraints (P2002), the transactions and the optimistic-concurrency race test all behave the same as on SQLite.
- Cleanup verified: nothing is listening on 54329, the data dir is removed, and the SQLite suite still passes (255). A pre-existing PostgreSQL Windows service on port 5432 belongs to the machine and was not touched.
- A CI job `postgres` runs `npm run test:pg` on every push. BLOCKERS 6.2 is marked resolved. The README lists the script.
- Also deleted old scratch files under the ignored `.tmp/` that held local test admin tokens.

## 2026-10-21 21:00: Task 7.3: Skeptical engine review

- New `src/engine/__tests__/edge-cases.test.ts` (24 tests) covers the gaps the existing suites didn't pin down:
  - Round robin at 2, 3, 5, 17 and 128 teams (128 gives 127 rounds and 8,128 unique pairings).
  - Single and double elimination played to completion at 2, 3, 5, 17 and 128 teams.
  - Groups + knockout with 17 teams (uneven groups 5/4/4/4, advancers capped by the smallest group).
  - The scheduler with zero slots.
  - All-draw tables, a perfect 4-way cycle, and a 3-way cycle with no seed in the chain (alphabetical, then id).
  - Deep double-elimination edits: flipping a round-one result after the entire bracket is played invalidates the winners and losers paths through to GF1; untouched results survive; GF2 returns to PENDING; replaying still eliminates everyone after two losses. Turning GF1 into an upset brings the "not needed" reset match back.
- **Bugs found and fixed:**
  1. **Duplicate team ids were accepted** by the single-elimination, double-elimination and groups + knockout generators (only the round robin checked). A bracket could contain the same team twice. They now throw.
  2. **Duplicate seeds made brackets depend on input order.** The generators used a stable sort on seed alone, so two calls with the same teams in a different order produced different brackets. The service always assigns unique seeds, so this was latent, but the engine contract should be deterministic.
  - Fix for both: new `orderBySeed` in `src/engine/seeding.ts` (seed, then id; rejects duplicate ids), used by every generator and `planStages`.
- Tests: 25 new, 255 total. Engine coverage after the change is shown below.
- Engine coverage after 7.3: lines 100 %, branches 97.16 %.

## 2026-10-21 20:40: Task 7.2: Secrets and junk audit

- Checked:
  - Tracked files for `.env`, `*.db`, build, coverage and test output: none tracked. The full history also never contained `.env` or `*.db` files.
  - Secret patterns (GitHub tokens, OpenAI-style keys, AWS keys, private keys, credentialed Postgres URLs, `password=`): no matches.
  - Personal data (account name, email): none in tracked files.
  - Largest tracked file: `package-lock.json` at 308 KB; everything else is under 60 KB.
- `.env.example` contains only the SQLite path and commented placeholders. Admin tokens printed by the seed script and saved during manual testing live only in the ignored `.tmp/` and the terminal.
- Fixed: `.gitignore` used trailing-slash directory patterns, which only match once the directory exists (`git check-ignore playwright-report` reported NOT-IGNORED). It is rewritten with slash-agnostic patterns, plus `.vercel`, `.env.*.local`, `*.log` and OS files.

## 2026-10-21 20:30: Task 7.1: Independent clean-state verification

- Method: fresh `git clone` into a scratch directory, `npm ci` (463 packages, 31 s), `cp .env.example .env`, `prisma migrate deploy`, then every check. Nothing reused from the working copy.
- Measured results:
  - `npm run lint`: 0 problems.
  - `npm run typecheck`: 0 errors.
  - `npm run test:cov`: **34 test files, 230 tests, all passing**. Overall coverage 97.22% lines, 96.07% branches. **Engine: 100% lines, 97.11% branches**, 100% functions.
  - `npx playwright test`: **8 passed** (4 scenarios × desktop and mobile) against an isolated production build.
- `npm audit --omit=dev`: 5 advisories (1 moderate, 4 high), all in build/CLI tooling:
  - `postcss` (bundled by `next`, used to compile our own CSS at build time);
  - `deepmerge-ts` via `@prisma/config` (the Prisma CLI's config loader).
  - Neither processes user input at runtime. The only offered fix is a forced major upgrade to Next 16; not taken now (logged as a known limitation).
- These numbers match the Phase 6 summary.

## 2026-10-21 19:50: Task 6.5: docs/INTERVIEW_NOTES.md

- Plain-language answers, each pointing at the backing code: architecture, byes (including double-elimination "ghost" byes), edited results (propagation, invalidation, policy, versions), derived standings and recursive head-to-head, live updates and how to scale them (Redis pub/sub, edge caching), the scheduler heuristic and why its tie-break exists, testing strategy, and next steps.
- Next: Gate 6 (a fresh clone runs with the documented steps only).

## 2026-10-21 19:35: Task 6.4: README

- Rewritten README sections: pitch, demo note, screenshot placeholders (table with target paths under `docs/screenshots/`), feature list, Mermaid architecture flowchart plus layer summary, getting started, full script table, API table (including the status and events routes), testing strategy, design decisions, "what I'd improve next", and project layout.
- Screenshots are placeholders, as the roadmap asks. Real images need the deployed demo.
- Next task: 6.5 INTERVIEW_NOTES.

## 2026-10-21 19:15: Task 6.3: Deployment config (Vercel + Neon)

- `vercel.json`: Next.js framework, `buildCommand: npm run build:prod` (Postgres client, `migrate deploy`, `next build`).
- `docs/DEPLOYMENT.md` covers:
  - Neon setup (pooled `DATABASE_URL` with `pgbouncer=true`, direct `DIRECT_URL`) and the env var table.
  - Seeding production and the two-schema workflow for future migrations.
  - A deploy checklist.
  - Honest notes on serverless limits for SSE and rate limiting.
- Serverless real-time hardening (decision):
  - The in-memory hub only reaches viewers on the same instance. The `/events` route sets `maxDuration = 60`, so streams recycle and the client refetches on each reconnect.
  - `useLiveView` also re-syncs every 30 s while connected. Worst case on Vercel is about 30 s; on a single server, updates stay instant.
  - Redis pub/sub (Stretch S.2) is the documented fix.
- Not deployed: deploying needs the owner's Vercel and Neon accounts. The config and docs are ready.
- Tests: 230 passing; lint and typecheck clean.
- Next task: 6.4 README.

## 2026-10-21 18:55: Task 6.2: PostgreSQL for production, env vars documented

- Prisma cannot switch providers by environment variable, so production uses a generated schema.
  - `scripts/postgres-schema.mjs` (`npm run db:pg:schema`) writes `prisma/postgres/schema.prisma`: same models, `postgresql` provider, plus `directUrl = env("DIRECT_URL")` because Neon's pooled connection cannot run migrations.
  - Its migrations live in `prisma/postgres/migrations/`. The init migration was generated offline with `prisma migrate diff --from-empty --to-schema-datamodel` (no database needed).
- New scripts: `db:pg:schema`, `db:pg:generate`, `db:pg:deploy`, and `build:prod` (generate the Postgres client, apply migrations, `next build`).
- Drift guard: `postgres-schema.test.ts` fails if the generated schema is stale or the migration lacks a table for any model.
- Env vars documented in `.env.example`: `DATABASE_URL` (SQLite in dev, pooled Postgres in prod), `DIRECT_URL`, `NEXT_PUBLIC_SITE_URL`, and both rate limits.
- Not verified against a live PostgreSQL server (none available here); logged in BLOCKERS.md with exact verification steps. The schema passes `prisma validate`.
- Tests: 3 new, 230 total.
- Next task: 6.3 deployment config (Vercel + Neon).

## 2026-10-21 18:30: Task 6.1: Seed script with three demo tournaments

- `src/server/seed.ts` (`seedDemo(db)`) builds the demo tournaments linked from the landing page through the real services, so propagation, standings and versions are exactly what users get:
  - `demo-league`: 8-team round robin, 20 results, one match live.
  - `demo-cup`: 12-team single elimination with a third-place match, 4 byes for the top seeds, 6 results, one match live.
  - `demo-world-cup`: 16 teams in 4 groups of 4, top 2 advance; all 24 group matches and the 4 quarter-finals played, semi-finals ready.
  - All three are auto-scheduled across two fields.
- Scores come from the seeded PRNG, so every run is identical. Knockout draws are nudged into a winner. Re-running deletes earlier demo copies first (idempotent). Fixed slugs are set after creation; admin tokens are random each run and printed by `npm run db:seed`.
- `prisma/seed.ts` now calls `seedDemo` and prints the public and admin links, replacing the 0.3 stub.
- Found while testing: playing the earliest-scheduled match first meant a knockout tie could be played as soon as its two groups ended, before other groups (correct scheduler behaviour, odd for a demo). The seed now plays league stages first, then knockout rounds in order.
- Verified: `npm run db:seed` populates the dev DB and `/t/demo-world-cup` shows the bracket with quarter-finals played.
- Tests: 2 new, 227 total (shapes of all three demos, repeatability).
- Next task: 6.2 PostgreSQL for production.

## 2026-10-21 17:50: Gate 5: passed

- `e2e/realtime.spec.ts` uses two isolated browser contexts, an organizer and a viewer.
  - The viewer's page reaches live mode. "Mark live" in admin makes "Live now" appear for the viewer.
  - Saving 2-1 in admin updates the viewer's derived league table (Rovers 3 pts) and shows "Champion: Rovers". A `window` marker proves the viewer never reloaded.
- It passes on desktop and mobile; the full E2E suite is 8/8. Unit and integration tests: 225 passing; lint and typecheck clean.
- Next task: 6.1 seed script with demo tournaments.

## 2026-10-21 17:50: Task 5.3: Live match status and indicators

- New service `setMatchStatus`: SCHEDULED ⇄ LIVE only (finished, pending and bye matches are refused), with the same `expectedVersion` check and version-guarded write as results, publishing `match_updated` after the commit. A LIVE match is finished by entering its result as usual.
- New route `PUT /api/t/:slug/matches/:matchId/status` (admin, zod `matchStatusBody`). This is the one route beyond DESIGN.md's API list; task 5.3 needs a way to mark matches live. It has been added to the route inventory and API tests, and to the README.
- UI:
  - The admin result row has a "Mark live" / "End live" toggle and a pulsing "Live" label.
  - The public page has a "Live now" section above the tabs. Match cards already show "Live" as text plus a dot, with an accent border.
- Tests: 5 new, 225 total (service, route, auth guard).

## 2026-10-21 17:15: Task 5.2: Public page subscribes, refetches, polling fallback

- `src/components/use-live-view.ts` (`useLiveView`) opens an `EventSource` on `/api/t/:slug/events`. On `match_updated` or `tournament_updated` it refetches the full public view, debounced 250 ms. It applies the full current state rather than patches, so a missed event can never leave the page wrong (DESIGN.md).
  - It also refetches after a reconnect and when the tab becomes visible again.
  - Fallback: if `EventSource` is unavailable, or SSE errors 3 times in a row without opening, it closes the stream and polls every 10 s (TECHSTACK.md).
- The public page shows a small "Updates automatically" / "Refreshing every 10 s" note next to the status badge.
- The admin page uses the same hook, so two organizers see each other's changes without reloading. Optimistic result entry still works through the hook's `setView`.
- Verified in the browser: with the public page open, a result posted through the API appeared within about 1.5 s without a reload (a JS marker on `window` survived). The automated proof is Gate 5's E2E test (5.3).
- Next task: 5.3 live match status and indicators.

## 2026-10-21 16:55: Task 5.1: SSE hub and /events endpoint

- `src/server/events.ts`: an in-memory `eventHub` keyed by slug, with subscribe (returns unsubscribe), publish and `subscriberCount`. A listener that throws is isolated from the others. It is kept on `globalThis` so dev hot reloads don't orphan connections. Events are `match_updated { matchIds }` and `tournament_updated`.
- Services publish after their transaction commits, never inside it, so a rolled-back write never notifies anyone:
  - `recordResult`/`editResult` publish `match_updated` with every changed match.
  - `startTournament`, the team changes and `scheduleTournament` publish `tournament_updated`.
  - Team writes now share a `withTeamChange` helper for this.
- `GET /api/t/:slug/events` returns a `text/event-stream` with `retry: 3000`, one `event:`/`data:` frame per event, a 25 s comment heartbeat, and `no-cache, no-transform` plus `X-Accel-Buffering: no` so proxies don't buffer. It unsubscribes on client abort or stream cancel, and returns 404 for unknown slugs.
- The route inventory test now includes the events route, which is covered in its own suite.
- Test fix: the shared fixture `makeTournament` called `addTeams([])` for zero teams, which correctly fails validation. The fixture now skips the call; the service behaviour is unchanged.
- Tests: 5 new, 220 total. Covered: hub delivery and isolation, the order of published events across a real flow (failed writes publish nothing), and the stream contents and unsubscription.
- Next task: 5.2 public page subscribes and refetches.

## 2026-10-21 16:30: Gate 4: passed (Playwright walkthrough)

- `e2e/walkthrough.spec.ts` runs on desktop Chrome and a Pixel 7 profile. All 6 pass.
  1. A full knockout through the UI only: create via the wizard, open the admin link (token stripped from the URL), paste 4 teams, reseed with a button, preview, start via the dialog, and enter both semis and the final. Then flip a semi-final, confirm the reset dialog naming the final, replay the final, and check the public page shows "Champion", "Completed", the Bracket tab by default, and fixtures.
  2. A round robin where a result puts the winner top of the derived "League" table with 3 points.
  3. Unknown slugs return 404 with the not-found page.
- Isolation (`e2e/start-server.mjs`): a fresh `prisma/e2e.db` with migrations applied, a production build in `.next-e2e` (`distDir` is configurable via `NEXT_DIST_DIR`), port 3100 and relaxed rate limits. Running E2E never touches dev data or a running `npm run dev`.
  - Decision: production build rather than `next dev`, because the dev-tools overlay button ("Open Next.js Dev Tools") collided with role locators and on-demand compilation made timing flaky.
- CI: a new `e2e` job (after `check`) installs Chromium and runs `npm run test:e2e`, uploading traces on failure.
- Dependencies: @playwright/test (TECHSTACK).
- Unit and integration tests: 215 passing; lint and typecheck clean.
- Next task: 5.1 SSE hub and `/events` endpoint.

## 2026-10-21 15:50: Task 4.6: Mobile polish, dark mode, accessibility pass, OG metadata

- Mobile (checked at 375 px in the browser):
  - Standings hide the F/A columns below `sm`, so P W D L GD Pts fit without scrolling. There is no page-level horizontal overflow.
  - Admin result rows restack on phones (full team names, Save on its own line) and show each match's label, which distinguishes "3rd place" from "Final".
  - Group tables go two-up only at `xl`. Tables no longer have a min-width that overflowed in two columns.
- Dark mode follows the OS. Light mode was also checked in the browser.
- Accessibility:
  - A scripted audit of `/`, `/new`, a public page, the admin page and a bracket page found no unlabelled controls, no nameless buttons or links, exactly one h1, and `lang` set.
  - It did find a heading jump (h1→h3) in the bracket and the single-stage fixtures list, and duplicate ids on round headings. Both fixed: bracket section titles are h2, round headings are h2 or h3 by depth, and sections use `aria-label`.
  - Earlier work already provides: a skip link, a visible focus ring, labelled score inputs, keyboard tabs, native `<dialog>`, and text alongside every colour cue.
- OG metadata:
  - `generateMetadata` on `/t/[slug]` sets title, description, canonical, Open Graph and a Twitter `summary_large_image` card.
  - `opengraph-image.tsx` renders a 1200×630 preview card (name, sport, format, team count, status) with the built-in `next/og`, so no new dependency.
  - `metadataBase` comes from `NEXT_PUBLIC_SITE_URL`.
- Added `src/app/not-found.tsx`.
- Next: Gate 4 (Playwright walkthrough).

## 2026-10-21 15:10: Task 4.5: Bracket visualization

- `src/lib/bracket-layout.ts` (pure, tested): `layoutBracket` places matches in one column per round.
  - Round-one matches stack one per row. Later matches are centred on their in-section feeders; a single feeder keeps the same height, which suits losers-bracket drop-down rounds.
  - Matches with no in-section feeder (the third-place match) go below the column.
  - It also returns the feeder→match edges.
- `Bracket` component: absolutely positioned compact `MatchCard`s with SVG elbow connector lines and round headings per column. It sits in a horizontally scrollable, focusable container so it works on mobile.
  - Double elimination renders Winners, Losers and Grand-final sections. GF1→GF2 is connected because GF2 is fed by GF1's winner.
  - Winners are in bold, TBD and bye slots are muted italics, and status is text.
- The public page gains a Bracket tab for SINGLE_ELIM and DOUBLE_ELIM stages (including the knockout of groups + knockout). The default tab is Standings when league tables exist, otherwise Bracket.
- Verified visually on a 6-team double elimination with 7 results: top-seed byes, connectors, the winners final, and losers-bracket byes propagated from losers of bye matches.
- Tests: 4 new, 215 total.
- Next task: 4.6 mobile polish, dark mode, accessibility, OG metadata.

## 2026-10-21 14:40: Task 4.4: Public page with standings and fixtures tabs

- `/t/[slug]`: a server-rendered page (`force-dynamic`, metadata title from the tournament) that passes the view to the client `PublicTournament`. Unknown slugs give 404.
- Header: sport, format, team count, name, status badge (Live / Upcoming / Completed), a Share button that copies the URL (read after hydration to avoid a mismatch), and a champion banner once decided.
- Tabs (`src/components/ui/tabs.tsx`): WAI-ARIA tablist with arrow/Home/End keys and a roving tabindex. Standings shows only when there are league stages, and is then the default tab.
- `StandingsTable`: P W D L F A GD Pts with `<abbr>` titles, sticky header and horizontal scroll on narrow screens. Qualification places are highlighted with a background, a left bar, a visible "Q" and screen-reader text, so meaning never relies on colour alone.
- `FixturesList` and `MatchCard`: grouped by stage and round. Each card shows the score, winner in bold (plus screen-reader "winner"), TBD slots in muted italics with their source ("Winner of SF 1"), Live/FT/Bye/Not needed status as text, and kick-off time and venue when scheduled.
- Before the start, the page lists the teams by seed with a note that fixtures will follow.
- Verified in the browser on a groups + knockout tournament with partial results: both group tables render with derived standings and Q markers.
- Next task: 4.5 bracket visualization.

## 2026-10-21 14:10: Task 4.3: Fixtures preview, start, result entry, edits with confirmation

- Before the start, `StartPanel` previews fixtures in the browser with the same pure `planStages` the server uses: match and round counts per stage, round-one pairings, and a readable error when the settings cannot work (e.g. too few teams for the groups). Start asks for confirmation in a native `<dialog>` (`ConfirmDialog`), explaining that teams lock.
- After the start, `ResultsPanel` shows every stage grouped by round (double elimination in order: winners, losers, grand final).
  - Each playable match is a labelled form with two numeric score inputs and Save/Update, operable from the keyboard.
  - Pending slots show where teams come from ("Winner of SF 1", "Group A 1st"). Byes show "Advances on a bye" or "Not needed".
  - Client-side checks give whole-number scores and "Knockout matches need a winner" before any request is sent.
  - Saving is optimistic (`withOptimisticResult`), then replaced by the server's propagated view. On failure the view is rolled back. `expectedVersion` is always sent; VERSION_CONFLICT shows the message and reloads.
  - CONFIRMATION_REQUIRED opens a dialog listing the matches whose results will be cleared; confirming resends with `confirmReset`.
- `SchedulePanel` (DESIGN organizer step 6, using the existing endpoint): venues, start time, slot length and rest slots. It reports how many matches did not fit.
- New pure modules, tested:
  - `src/lib/match-labels.ts`: round names (Final, Semi-finals, Round of 16, Winners final, Losers round N, Grand final (reset)), short labels (SF 1, QF 2, WB R2 M1, 3rd place), ordinals and source labels.
  - `src/lib/view-model.ts`: match index, team names, slot text, rounds per stage, walkover detection, config from view, optimistic result, `allowsDraws`.
- Verified in the browser on a 4-team single elimination with a third-place match:
  - The preview matched (1v4, 2v3, 4 matches).
  - Start went through the dialog. A knockout draw was blocked client-side.
  - Both semis saved and filled the final and third-place match. The final was saved.
  - Flipping a semi raised the confirmation listing the final; confirming reset it and re-seeded the final with the new winner.
  - A redundant "Final (Final)" label in that dialog was found and fixed.
- Tests: 11 new, 211 total.
- Next task: 4.4 public page.

## 2026-10-21 13:20: Task 4.2: Admin team management and seed reordering

- `/t/[slug]/admin` (server page, `noindex`) loads the view with `loadPublicView`, which is React-`cache`d per request and returns null for unknown slugs (404). It renders the client `AdminApp`.
- `AdminApp`: header with status badge and public link, an aria-live notice area, and shared `AdminActions`. `api` calls admin endpoints with the bearer token. `run` performs a write, refreshes the view and reports success or the API error; on UNAUTHORIZED it forgets the stored token.
- `useAdminToken`: moves `?token=` from the admin link into localStorage (per slug) and removes it from the address bar. Without a token, the page explains that the admin link is needed and links to the public page.
  - Bug found in the browser and fixed: a raw `history.replaceState` in a child effect was undone by the App Router's own initial history entry, so the token reappeared. It now uses `router.replace`.
- `TeamManager`: paste box (one per line; commas and tabs also split) with a live count. The seed list supports drag-and-drop plus keyboard-operable ↑/↓ buttons and remove buttons with descriptive aria-labels.
- `StatusBadge`: Draft / Upcoming / Live / Completed / Archived as text, with a pulsing dot for Live, so meaning never depends on colour alone.
- Pure helpers `parseTeamList` and `moveItem` in `src/lib/team-list.ts` are tested, including a permutation property.
- Verified in the browser: adding 5 teams, moving a team up, removing a team (seeds close up), and the token moving out of the URL.
- Tests: 3 new, 200 total.
- Next task: 4.3 fixtures preview, start, result entry, edits.

## 2026-10-21 12:40: Task 4.1: Landing page and create wizard

- Landing page (`/`): hero, "Create a tournament" CTA, feature list, and links to three demo tournaments. The slugs `demo-league`, `demo-cup` and `demo-world-cup` live in `src/lib/demo.ts`; the seed script (6.1) will create them.
- Layout: header with brand and CTA, skip link, footer. One emerald accent colour defined as Tailwind `@theme` tokens. Dark mode follows the OS (`prefers-color-scheme`) and the global focus ring is visible.
- Create wizard (`/new`) in three steps:
  1. Basics: name, plus sport with datalist suggestions.
  2. Format and rules: format radio cards with help text; per-format options (legs and points for league formats, groups and advancers, third place, grand-final reset); edit policy.
  3. Review.
  - The wizard validates per step with the shared zod schema, then shows the success panel with the copy prompt from DESIGN.md, the admin link and a copy button.
- `src/lib/wizard.ts` (pure, tested) maps form state to a create request and keeps only the settings relevant to the chosen format. `src/lib/api-client.ts` (`apiFetch`, `ApiError`) is the typed client.
- UI kit: small hand-written components in the shadcn style (`Button`, `Field` with label/hint/error ARIA wiring, `Card`, `CopyButton`). Decision: shadcn/ui is a copy-in pattern, so writing a handful of components avoids pulling in Radix, cva and the rest for the few controls this app needs.
- Admin link format: `/t/{slug}/admin?token=…`, as in TECHSTACK.md. The admin page (4.2) moves the token into localStorage and strips it from the URL.
- Verified in the browser: empty-field validation messages, step navigation, and creation through the real API reaching the success panel.
- Tests: 4 new (wizard mapping), 197 total. Added `.claude/launch.json` for the dev server.
- Next task: 4.2 admin team management.

## 2026-10-21 12:00: Gate 3: passed

- Every route file under `src/app/api` is exercised for success, validation failure, auth failure and state conflicts. The inventory test fails if a new route file appears without being added to the suite (the SSE route is excluded until 5.1 adds its own tests).
- Every route with a body validates it with a zod schema from `src/lib/api-schemas.ts`. Path params are checked by the services (404 for unknown or foreign ids).
- 193 tests passing; lint, typecheck and `next build` are clean. README now documents the API.
- Next task: 4.1 landing page and create wizard.

## 2026-10-21 12:00: Task 3.4: API tests

- `src/server/api/__tests__/routes.test.ts` (20 tests) calls the real route handlers against a temporary SQLite DB.
- Coverage by area:
  - Create: success, bad config, malformed JSON.
  - Public view: no token leakage, 404.
  - Auth: missing, wrong and cross-tournament tokens; unknown slug; every admin route guarded.
  - Teams: add, duplicates, after-start; remove, unknown team, after-start; reorder, partial order, bad body.
  - Start: success, too few teams, twice.
  - Results: success with propagated view, invalid score, knockout draw, unknown match, another tournament's match, stale version, confirmation-required then confirmed reset.
  - Schedule: success, invalid body, before start.
- Each test uses its own fake client IP so per-client rate limits don't interfere.

## 2026-10-21 11:35: Task 3.3: Rate limiting on writes

- `src/server/api/rate-limit.ts`: a fixed-window in-memory `RateLimiter` with an injectable clock and pruning of expired windows past 10k keys, plus `clientKey` (first `x-forwarded-for` hop, then `x-real-ip`) and `enforceRateLimit`, which throws RATE_LIMITED (429 with `Retry-After`).
- Limits: tournament creation is 10 per hour per client; every admin write is 120 per minute per client. Both are configurable via `RATE_LIMIT_CREATE_PER_HOUR` and `RATE_LIMIT_WRITES_PER_MINUTE`, documented in `.env.example`.
- The write limit is applied inside `requireAdmin`, before the token check, so admin-token guessing is throttled too. Public GETs are not limited; they are cheap and can be edge-cached.
- Known limitation: the limiter is per server instance (in memory). The multi-instance fix is Redis, the same move as the SSE hub (Stretch S.2).
- Tests: 6 new, 173 total, at unit level and against the real route handlers.
- Next task: 3.4 API tests.

## 2026-10-21 11:15: Task 3.2: Routes and admin auth

- Every route from DESIGN.md is implemented as a Next.js App Router handler under `src/app/api/`:
  - `POST /api/tournaments` returns 201 `{ slug, adminToken }`.
  - `GET /api/t/:slug` returns the public view with `Cache-Control: no-store`.
  - `POST /teams` returns 201 `{ teams }`.
  - `DELETE /teams/:teamId` and `PUT /teams/order` return `{ teams }`.
  - `POST /start` returns the view.
  - `PUT /matches/:matchId/result` returns `{ changedMatchIds, resetMatchIds, status, view }`. The view is included so the admin UI updates without a second request.
  - `POST /schedule` returns `{ scheduled, unscheduled }`.
  - The SSE `/events` route arrives in 5.1.
- Admin guard: `requireAdmin(request, slug)` reads `Authorization: Bearer <token>` and checks it in constant time. It runs before the body is parsed, so unauthenticated requests get 401 regardless of payload.
- New service `scheduleTournament`, behind `POST /schedule`. It replaces the tournament's venues, runs the engine scheduler over open matches (generous slot budget: open × (rest + 1) + 1), sets `scheduledAt = startTime + slot × slotMinutes` and the venue, and clears the schedule of matches that don't fit. It runs in one transaction and bumps versions.
- API tests call the route handlers directly. `useApiTestDb()` points `getDb()` at a fresh SQLite DB through the same global slot used for the dev hot-reload cache.
- Tests: 4 new, 167 total (schedule service plus an end-to-end API smoke test). `next build` passes, which validates the handler signatures.
- Next task: 3.3 rate limiting.

## 2026-10-21 10:50: Task 3.1: zod schemas and error format

- `src/lib/api-schemas.ts` defines the request body schemas for every write endpoint: create tournament, add teams, reorder, result, schedule. It also defines the `ApiErrorBody` type. The schemas live in `lib/` so client forms validate with the same rules.
- The services now reuse these schemas instead of keeping their own copies. Validation rules exist exactly once.
- `src/server/api/http.ts`:
  - `json`.
  - `errorResponse`: ServiceError → its status plus `{ error: { code, message, details? } }`; ZodError → 400; anything else → generic 500 with the cause logged server-side only; `Retry-After` on 429.
  - `parseBody`: malformed JSON and schema failures → 400 VALIDATION with zod's flattened details.
  - `handle`: wraps a handler and converts thrown errors.
  - `bearerToken`.
- Tests: 8 new, 163 total.
- Next task: 3.2 routes and admin auth.

## 2026-10-21 10:30: Gate 2: passed

- All 155 tests pass, including the service integration tests against temporary SQLite databases. Lint and typecheck are clean.
- State-transition coverage:
  - The full transition table is asserted, including illegal moves (ARCHIVED→IN_PROGRESS, DRAFT→IN_PROGRESS).
  - Starting twice or from DRAFT is refused.
  - Team changes after the start are refused.
  - Results are refused before the start, on pending matches and on byes.
  - COMPLETED→IN_PROGRESS happens when an edit re-opens matches.
- Coverage: overall 99.2% lines; engine 100% lines, 96% branches; services above 92%. `db.ts` is untested because tests inject their own client; it is covered by API and E2E tests later.
- Next task: 3.1 zod schemas and error format.

## 2026-10-21 10:30: Task 2.7: Optimistic concurrency via match version

- `recordResult` / `editResult` accept `expectedVersion`. If it is stale, they throw VERSION_CONFLICT (409, "This match was changed by someone else. Reload to see the latest result.", `details: { matchId, currentVersion }`) and change nothing.
- Every changed row is written with `updateMany where { id, version }`, so a concurrent write that lands between the read and the write also aborts the transaction with VERSION_CONFLICT. This applies even without `expectedVersion`.
- Without `expectedVersion`, the behaviour is last-write-wins per match, as DESIGN.md describes.
- Tests: 4 new, 155 total, including two simultaneous writers with the same version (exactly one wins).

## 2026-10-21 10:10: Task 2.6: getPublicView

- `getPublicView(db, slug)` returns a `PublicView` (types in `src/lib/public-view.ts`, shared with the UI).
  - Contents: tournament (slug, name, sport, status, format, public rules), teams, venues, and stages with matches. ROUND_ROBIN and GROUP stages also get standings computed on read with `computeStandings`; standings are never stored.
  - Excluded: the admin token hash, the tournament's internal id and the edit policy.
- `championOf` (pure, in `lib/`): the final's winner for single elimination and groups + knockout. For double elimination it is the GF2 winner, or the GF1 winner once GF2 is "not needed". For a round robin it is the leader, only once COMPLETED.
- Accepted trade-off: match ids carry the tournament id as a prefix (needed for global uniqueness), so the internal id is indirectly visible. It is not a secret (edits need the admin token), and this is documented here.
- Tests: 6 new, 151 total. Covered: no secrets in the serialised JSON, derived standings, per-group tables, champions for every format (including the double-elimination reset), not-found, and pre-start views.
- Next task: 2.7 optimistic concurrency.

## 2026-10-21 09:50: Task 2.5: recordResult and editResult with propagation and invalidation policy

- `recordResult(db, tournamentId, matchId, { homeScore, awayScore, confirmReset })` runs in one transaction:
  1. Validate status (IN_PROGRESS or COMPLETED) and match readiness. Both teams must be known; byes cannot be scored.
  2. Apply the score.
  3. Recompute group rankings for finished groups and run `propagate` over every match of every stage.
  4. Enforce the edit policy.
  5. Persist only the changed rows, bumping `version`.
  6. Set COMPLETED when every match is finished, or back to IN_PROGRESS if an edit re-opened matches.
- `editResult` is the same path but requires an existing result. One implementation means record and edit cannot drift apart.
- Edit policy: under BLOCK_EDIT, an edit that changes participants of already-played matches gets EDIT_BLOCKED. Under RESET_DOWNSTREAM (the default), it gets CONFIRMATION_REQUIRED with `details.invalidated` (id, round, teams) unless `confirmReset: true`, in which case those results are cleared. Score-only edits that keep the same winner never invalidate anything.
- Assumption (DESIGN.md "draws in knockout"): draws are rejected in knockout stages (single, double, and the knockout of groups + knockout) rather than adding an extra-time/penalties field. Draws are allowed in ROUND_ROBIN and GROUP stages.
- Added `standingsConfigOf(config)` to `src/lib/tournament-config.ts`, and a shared integration-test fixture helper (`src/server/__tests__/fixtures.ts`).
- Tests: 10 new, 145 total. Covered: draws, winner advancement, completion, invalid targets, groups feeding the knockout, re-resolution, confirmation then reset, BLOCK_EDIT, score-only edits, and COMPLETED→IN_PROGRESS on reset.
- Next task: 2.6 getPublicView.

## 2026-10-21 09:20: Task 2.4: startTournament

- `src/lib/plan-stages.ts`: `planStages(config, teams, idPrefix)` picks the generator for the format and propagates byes. It is pure and lives in `lib/` so the admin UI can preview fixtures client-side with the same code (no preview endpoint needed).
- `startTournament(db, id)` runs in one transaction: checks the REGISTRATION→IN_PROGRESS transition and at least 2 teams, plans the stages, inserts stages (stage `config` stores `groupLabel`) and matches, writes team group labels, and sets IN_PROGRESS.
- Engine errors from an impossible configuration (e.g. 3 groups with 5 teams) become VALIDATION (400), and the transaction rolls back.
- Ids: every stage and match id is prefixed with `{tournamentId}-`.
- Tests: 6 new, 135 total. Covered: all four formats, bye propagation, group labels, illegal starts and rollback.
- Next task: 2.5 recordResult and editResult.

## 2026-10-21 09:00: Task 2.3: Team management with lifecycle validation

- `src/server/lifecycle.ts` holds the tournament state machine:
  - DRAFT→REGISTRATION→IN_PROGRESS→COMPLETED, and any non-archived state can go to ARCHIVED.
  - COMPLETED→IN_PROGRESS is allowed so an organizer can edit a result after the end.
  - `assertTransition` and `assertStatus` throw INVALID_STATE.
- `src/server/services/teams.ts`:
  - `addTeams` (batch, trimmed, next free seeds, max 128, case- and whitespace-insensitive duplicates rejected within the batch and against existing teams with DUPLICATE and the offending names).
  - `removeTeam` (closes the seed gap).
  - `reorderTeams` (must be a full permutation).
  - `listTeams`.
  - Every write runs in a transaction, and changes are refused once the tournament has started. The message suggests a forfeit instead.
- Assumption: forfeits are not a roadmap task. They are mentioned in DESIGN.md's edge cases, and recording a walkover result covers them for now (logged in BLOCKERS.md as a product decision).
- Tests: 8 new, 129 total. They include the full transition table and illegal moves.
- Next task: 2.4 startTournament.

## 2026-10-21 08:45: Task 2.2: createTournament

- `createTournament(db, { name, sport, config })`:
  - Validates with zod and starts the tournament in REGISTRATION.
  - Slug is `slugify(name)` plus a 6-character random suffix, retried up to 5 times on unique-constraint collisions.
  - Admin token is 32 random bytes in base64url. It is returned once; only its SHA-256 hex hash is stored.
- `authorizeAdmin(db, slug, token)`: constant-time comparison (`timingSafeEqual` on the digests). A missing or wrong token gives the same UNAUTHORIZED error; an unknown slug gives NOT_FOUND.
- `src/lib/slug.ts` (`slugify`, which strips accents) and `src/server/security.ts` (token generation, hashing, comparison, random suffix).
- Decision: the random slug suffix means public URLs cannot be guessed from the name alone. They are still public by design.
- Tests: 6 new, 121 total (integration tests against a temporary SQLite DB).
- Lesson for future sessions: the Bash tool rewrites backslash escapes inside heredocs (`\u0300`, `\`). Source files are written with the Write and Edit tools instead.
- Next task: 2.3 team management.

## 2026-10-21 08:25: Task 2.1: DB client, repositories, test DB helper

- `src/server/db.ts`: a shared `getDb()` Prisma client (cached on `globalThis` for dev hot reload) and `Db`/`Tx` types.
- `src/server/errors.ts`: `ServiceError(code, message, details)` with stable codes mapped to HTTP status (400, 401, 404, 409, 429, 500).
- `src/server/repositories/tournament-repository.ts`:
  - Mappers between Prisma rows and engine objects. Source JSON is validated with zod when read back.
  - `loadAggregate` (tournament + teams by seed + stages by order, with matches sorted by bracket, round and position) and `findTournamentBySlug`.
  - `StoredMatch` extends the engine `Match` with `version`, `scheduledAt` and `venueId`. Engine functions spread matches, so these fields pass through untouched.
- `src/lib/tournament-config.ts`: zod schema for the tournament `config` JSON (format, legs, points, tiebreakers, third place, grand-final reset, groups, edit policy) with defaults. It lives in `lib/` so the client wizard can share it.
- Test DB helper (`src/server/__tests__/test-db.ts`): each test file gets a fresh SQLite file in `.tmp/test-db/` with every migration's SQL applied directly. No `prisma` subprocess is needed, so it is fast and parallel-safe.
- Tests: 7 new, 115 total. Covered: a full round-trip of generated matches through the DB, defaults, not-found errors, the DB-level duplicate-name constraint, and config validation.
- Dependencies: zod (TECHSTACK).
- Next task: 2.2 createTournament.

## 2026-10-21 08:00: Gate 1: passed

- 108 tests pass (all property tests included). Engine coverage: 100% statements, lines and functions; 96.96% branches. The 90% threshold is enforced by `npm run test:cov`. Lint and typecheck are clean.
- Next task: 2.1 DB client, repositories, test DB helper.

## 2026-10-21 08:00: Task 1.10: Double elimination

- `generateDoubleElimination(teams, { idPrefix, stageId, grandFinalReset })`:
  - The winners bracket (`w{r}m{p}`) reuses `buildBracketRounds`.
  - The losers bracket (`l{r}m{p}`) has 2(log2 N - 1) rounds. Round 1 pairs the winners round-one losers, then drop-down and consolidation rounds alternate.
  - Grand final: `gf1` is the winners champion (home) against the losers champion (away). `gf2` is the reset, played only if the away side wins `gf1` (handled in `propagate`). The reset can be turned off.
  - With 2 teams, the loser of the only match goes straight to `gf1`.
- Routing: `losersDropPosition` cycles reverse, swap halves, identity, reverse halves per winners round. A throwaway simulation over 1,200 random brackets (8-64 teams) compared four patterns. Losers-bracket rematch rates: always-reverse 6.9%, reverse/identity 3.7%, reverse/swap 3.8%, the 4-cycle 3.0%. The cycle was chosen. Some rematches are unavoidable in double elimination. The first drop-down round never has one when there are at least 8 slots.
- Byes need no special code. The loser of a bye is a bye (1.7), so odd team counts flow through the losers bracket.
- Test fixes (both were test bugs, not implementation bugs):
  1. The reset scenario kept playing after GF1, so GF2 had been played rather than left SCHEDULED. Assertions now check that GF2 was played and the losers champion won.
  2. The "no rematch in the first drop-down" property started at 4 teams. A 4-slot bracket has a single drop-down match where that rematch can't be avoided, so the property now starts at 5 teams. The reason is documented in the test.
- Tests: 13 new, 108 total. Property tests check that every team except the champion is eliminated after exactly 2 losses (with random results, 2-40 teams), the bracket shape (N-1 / N-2 / 2), propagation idempotence throughout, and that seed 1 wins with seed 2 as runner-up when favourites always win.

## 2026-10-21 07:30: Task 1.9: Scheduler

- `scheduleMatches(matches, { venues, slots, minRestSlots, groupStageIds })` returns `{ assignments, unscheduled }`. Slots are indices 0..slots-1; the service maps them to real times.
- Hard constraints: one match per venue per slot; a team plays at most once per slot with `minRestSlots` free slots between games; a match comes after its feeders plus the rest gap. For `groupRank` sources, every match of that group counts as a feeder (mapped via `groupStageIds`).
- Greedy, most-constrained-first. Among matches whose feeders are placed, the one with the fewest feasible (slot, venue) options goes first into its earliest option. Ties go to the match with the busiest team (most remaining matches), then lower round, then input order.
  - Decision: the team-load tiebreak was added because option counts alone tie at the start. A test case where a team must play once in each of 3 slots fails without it.
- FINISHED and LIVE matches are skipped and treated as played. Matches that do not fit, and everything depending on them, go into `unscheduled`.
- Tests: 10 new, 95 total. Property tests check that no hard constraint is ever broken for random round robins and brackets with random venues, slots and rest gaps; that every open match is either assigned or reported; that output is deterministic; and that everything is scheduled when capacity is ample.
- Next task: 1.10 double elimination.

## 2026-10-21 07:05: Task 1.8: Group + knockout

- `src/engine/group-knockout.ts`:
  - `groupLabel`: A..Z, then AA and onwards.
  - `assignGroups`: snake draft by seed.
  - `generateGroupKnockout(teams, { groups, advancePerGroup, legs, thirdPlaceMatch, idPrefix })` returns `{ stages, groupOf }`: one GROUP stage per group (round robin, ids `g{A}-r{r}m{p}`) plus a SINGLE_ELIM stage whose round-one sources are `groupRank`.
  - `resolveGroupRankings`: rankings only for fully finished groups, fed into `propagate({ groupRankings })`.
- Added `roundRobinMatches` in `round-robin.ts`, which turns fixtures into SCHEDULED matches. It is shared with plain round-robin tournaments.
- Knockout seeding:
  - Group winners take seeds 1..g in group order. Each lower rank tier uses the first rotation of the group order that avoids same-group pairs in round one.
  - With 2 groups this gives A1 vs B2 and B1 vs A2, as documented. It also works when g×k is not a power of two, in which case byes go to group winners.
- Validation: at least 1 group, at least 2 teams per group, advancePerGroup between 1 and the smallest group size, and at least 2 qualifiers.
- Tests: 11 new, 85 total. Property tests check that group sizes differ by at most 1 and top seeds are spread across groups, and that there is no same-group round-one pairing for 2-8 groups with 1-2 qualifiers each. An end-to-end test plays the groups and checks the knockout fills correctly.
- Next task: 1.9 scheduler.

## 2026-10-21 06:45: Task 1.7: Propagation

- `propagate(matches, { groupRankings })` returns `{ matches, invalidated }`. It walks the match DAG in topological order (Kahn's algorithm, stable, throws on unknown references or cycles) and resolves each source to a team, a bye or unknown.
- Rules:
  - Bye versus a team: auto-FINISHED, and the team advances.
  - Bye versus a bye: FINISHED with no teams, meaning the match is not needed.
  - The loser of a bye is a bye. This is what makes double-elimination losers brackets work with odd counts.
  - A grand-final reset (`GRAND_FINAL`, round 2) is not needed when GF1 is won by its home side, the winners-bracket champion.
  - If participants change: an unplayed match is re-resolved. A match with a result, or one that is LIVE, is reset and listed in `invalidated`, and the reset cascades. The service applies RESET_DOWNSTREAM or BLOCK_EDIT.
  - Matches without sources (round robin) are untouched.
  - A knockout match finished as a draw with no winner advances nobody. The service layer rejects such results.
- Decision: generators return the raw bracket and the service always runs `propagate` after generating and after every result, so there is only one place that resolves participants.
- Tests: 19 new, 74 total.
  - Property tests: idempotence at every step of randomly played brackets of 2-40 teams; seed 1 beats seed 2 in the final when favourites win, and every match finishes; input order is preserved.
  - Unit tests cover edits, cascading invalidation, LIVE matches, byes and double byes, group ranks, the grand-final reset, cycles and unknown references.
- Coverage: engine at 100% lines, 96.6% branches.
- Next task: 1.8 group + knockout.

## 2026-10-21 06:20: Task 1.6: Single elimination

- `generateSingleElimination(teams, { idPrefix, stageId, thirdPlaceMatch })` sorts teams by seed. `buildSingleElimination(entrantSources, ...)` takes any sources (used later for group qualifiers). `buildBracketRounds` is the shared tree builder that double elimination will reuse.
- Match ids are `${prefix}r{round}m{position}`, and the third-place match is `${prefix}3rd` (same round as the final, position 2).
  - Round one: team sources are resolved immediately, and a known team facing a bye gets a FINISHED match with itself as winner.
  - Later rounds: PENDING with `winner` sources. `propagate` (1.7) fills them.
- Assumption: `thirdPlaceMatch` is silently ignored when there are no semi-finals (2 teams), so a default-on UI option never causes an error.
- Test fix: the "seeds 1 and 2 in opposite halves" property initially included n=2. With 2 teams the only match is the final, so "halves" do not exist. The property now starts at 3 teams; the 2-team case is covered by its own test.
- Tests: 10 new, 55 total. Property tests check that the bracket is a valid tree for 2-70 teams: the match count, every feeder used once from the previous round, unique ids and all teams placed.
- Next task: 1.7 propagation.

## 2026-10-21 06:05: Task 1.5: Seeding

- `src/engine/seeding.ts`:
  - `bracketSize(n)`: next power of two, minimum 2 teams.
  - `seedBracket(size)`: standard order, built by doubling, e.g. 8 gives `[1,8,4,5,2,7,3,6]`.
  - `firstRoundPairs(n)`: seed pairs with null byes, which always go to the highest seeds. The better seed is always the home slot, so a bye is always in the away slot.
- Tests: 9 new, 45 total. Property tests check the order is a permutation, first-round pairs sum to size + 1, and the top 2^k seeds sit in distinct blocks of size/2^k, which implies seeds 1 and 2 can only meet in the final. Also checked: byes are exactly seeds 1..(size-n) and never two byes in one match.
- Next task: 1.6 single elimination.

## 2026-10-21 05:55: Task 1.4: Tiebreaker chain with recursive head-to-head

- `rankTeams` in `src/engine/tiebreakers.ts` walks the configurable chain (`points`, `headToHead`, `goalDifference`, `goalsFor`, `wins`, `seed`, `alphabetical`). Each criterion splits a tied group into tiers.
  - When `headToHead` splits a group, it is re-applied to each smaller tier using only that tier's matches (the recursive mini-table).
  - Any tie left after the chain is broken by team id, so the order is always total.
- `computeStandings` now uses `rankTeams`.
- Assumption: `headToHead` compares the mini-table on points, then mini goal difference, then mini goals scored (UEFA-style), rather than points alone. With points alone, many realistic ties are never separated by head-to-head.
- Tests: 9 new, 36 total.
  - Two-way head-to-head beating goal difference.
  - A 3-way cycle with identical scores falling through to overall goal difference.
  - A 3-way tie separated by mini goal difference when overall goal difference disagrees.
  - A 4-way tie that needs the recursive re-application. This case was found by a randomised search and pinned as a regression test.
  - Seed and alphabetical fallbacks.
  - Property tests: ranks form a permutation, the order is independent of input order, and points never increase down the table.
- Coverage: engine at 100% lines, 94% branches.
- Next task: 1.5 seeding.

## 2026-10-21 05:35: Task 1.3: Standings

- `tallyStandings(teams, matches, config)` tallies played, W/D/L, goals for/against, difference and points (points per result are configurable). Only FINISHED matches with both scores count, so byes and live matches are ignored, as are matches against teams outside the table.
- `computeStandings` returns ranked `StandingRow[]`. For now it orders by points, then seed. Task 1.4 replaces this with the full tiebreaker chain.
- Tests: 6 new, 27 total, including a property test that totals stay consistent (W = L overall, GF = GA, GD sums to 0, points = 3W + D).
- Next task: 1.4 tiebreaker chain.

## 2026-10-21 05:20: Task 1.2: Round-robin generator

- `generateRoundRobin(teamIds, { legs, seed })` returns `{ fixtures, byes, rounds }`.
  - Circle method: the last slot is fixed and the rest rotate.
  - Odd counts get a null bye slot. Pairings against it become `Bye` records.
  - The second leg mirrors the first with home and away swapped.
- Home/away orientation: the fixed slot alternates each round, and pair i is flipped when i is odd. This gives the minimum n-2 breaks: every team has at most 2 consecutive home or away games, and home/away counts differ by at most 1 per leg.
- `src/engine/random.ts`: a mulberry32 PRNG plus a seeded Fisher-Yates `shuffle`, so the engine never uses `Math.random`.
- Assumption: the architecture signature says `-> Fixture[]`. It returns `{ fixtures, byes, rounds }` instead, because the docs also require byes to be recorded.
- Tests: 14 new, 21 total. Property tests cover every pair meeting `legs` times, no double booking (including byes), round counts, home/away balance and leg mirroring.
- Next task: 1.3 standings.

## 2026-10-21 05:00: Task 1.1: Engine types

- `src/engine/types.ts` defines Team, Match, Source (team, winner, loser, groupRank, bye), Fixture, Bye, Stage, StandingRow, StandingsConfig and Tiebreaker, plus `DEFAULT_TIEBREAKERS` and `DEFAULT_STANDINGS_CONFIG` (3/1/0 points).
- `src/engine/match.ts` adds small helpers: `createMatch`, `hasResult`, `isBye` and `loserOf`.
- Decision (bye representation): byes need no extra column. A FINISHED match with exactly one team and no scores is a bye. A FINISHED match with no teams means "not needed" (a double bye in a losers bracket, or an unplayed grand-final reset). This keeps the DB schema and the engine model identical.
- Tests: 7 passing. Removed the toolchain smoke test now that real engine tests exist.
- Next task: 1.2 round-robin generator.

## 2026-10-21 04:45: Task 0.5: PROGRESS, BLOCKERS, initial README

- PROGRESS.md and BLOCKERS.md already existed with their templates, so they were kept. Added README.md with an overview, setup steps, the script table and the project layout.

## 2026-10-21 04:45: Gate 0: passed

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:cov` all pass locally, as does `prisma migrate deploy` on a fresh database (the CI-equivalent sequence).
- Next task: 1.1 engine types.

## 2026-10-21 04:40: Task 0.4: GitHub Actions CI

- `.github/workflows/ci.yml` runs on every push and pull request: `npm ci` (its postinstall runs `prisma generate`), `prisma migrate deploy`, lint, typecheck and `test:cov`, which enforces the engine coverage threshold. Node 22 LTS on ubuntu-latest.
- E2E (Playwright) joins CI in Phase 4, once there are flows to test.
- Verified locally: the same commands pass. The workflow itself cannot run until the repo is pushed to GitHub.
- Next task: 0.5 README, PROGRESS and BLOCKERS.

## 2026-10-21 04:35: Task 0.3: Prisma with SQLite, schema, initial migration

- `prisma/schema.prisma` models Tournament, Team, Stage, Match and Venue as described in ARCHITECTURE.md. Initial migration is `prisma/migrations/*_init`.
- Decisions:
  - Enum-like fields (status, stage type, bracket) are `String` columns validated in TypeScript, because Prisma enums are not portable to SQLite and the schema must later be mirrored for PostgreSQL.
  - `config`, `homeSource` and `awaySource` use Prisma `Json` (supported on SQLite since Prisma 6.2).
  - `Team.nameKey` (lower-cased name) has a unique index per tournament, so case-insensitive duplicates are rejected at the database level as well.
  - `Match.version` was added now, not in 2.7, to avoid a second migration. Task 2.7 adds the behaviour.
  - Stage and Match ids are supplied by the engine (prefixed per tournament) so source references (`winner of match X`) can be stored verbatim.
  - Default tournament status is REGISTRATION. A tournament is created with its format already chosen in the wizard, so DRAFT is kept in the state machine but is not the default. Assumption, recorded here.
- Scripts: `db:migrate`, `db:seed` (tsx `prisma/seed.ts`, a stub until 6.1), `db:generate`, and `postinstall: prisma generate`.
- Dependencies: prisma and @prisma/client (TECHSTACK); tsx (runs the TypeScript seed script).
- Next task: 0.4 GitHub Actions CI.

## 2026-10-21 04:20: Task 0.2: Vitest, coverage, fast-check

- Added `vitest.config.ts` (node environment, `@/` alias via vite-tsconfig-paths). V8 coverage covers engine, server and lib code, and enforces a 90% threshold on `src/engine/**`, so Gate 1 is checked automatically by `npm run test:cov`.
- Scripts: `test`, `test:watch`, `test:cov`. The `db:*` scripts come with Prisma in 0.3.
- Added `.gitattributes` (`eol=lf`) to stop CRLF churn on Windows.
- Tests: toolchain smoke test (fast-check property plus the path alias). 2 passing.
- Dependencies: vitest, @vitest/coverage-v8, fast-check (TECHSTACK); vite-tsconfig-paths (one line, so tests resolve the same `@/` alias as Next).
- Next task: 0.3 Prisma schema and initial migration.

## 2026-10-21 04:10: Task 0.1: Scaffold Next.js, ESLint, Prettier

- Hand-scaffolded Next.js 15.5 (App Router, React 19, TypeScript strict + `noUncheckedIndexedAccess`) and Tailwind CSS v4 via `@tailwindcss/postcss`. `create-next-app` refuses non-empty directories, so the files were written directly.
- ESLint 9 flat config extends `next/core-web-vitals` and `next/typescript`, plus `eslint-config-prettier`. Added an engine-purity rule: `src/engine/**` cannot import Next, React, Prisma, server code or Node I/O, and cannot call `Date.now` or `Math.random`.
- Decision: Next 15 rather than 16, because it is stable and still ships `eslint-config-next` for flat config.
- Tests: none yet (Vitest arrives in 0.2). `npm run lint`, `npm run typecheck` and `next build` pass.
- Dependencies: next, react, react-dom, tailwindcss, @tailwindcss/postcss, eslint, eslint-config-next, @eslint/eslintrc (FlatCompat loader for the Next config), prettier, eslint-config-prettier (stops ESLint and Prettier fighting over formatting). All are in TECHSTACK or are standard Next tooling.
- Next task: 0.2 Vitest + coverage + fast-check.
