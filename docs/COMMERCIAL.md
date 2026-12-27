# From a free tool to a product

Written on 2026-12-27. Each statement is one of three kinds, and says which:

- **Fact:** measured here, or read on the provider's own page on that day.
- **Hypothesis:** reasonable, with the reason given, but not tested.
- **Assumption:** nobody has checked it yet. No organizer outside this project has used Podium, so there is no
  evidence of demand, price or retention.

## 1. Where it stands

| Area              | State                                                                                                       | What is missing for strangers                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Product           | Create, sign-up, draw, schedule, results, tables, brackets, live public page, helpers, backup, next edition | Undoing a start; times for later Swiss rounds; several languages                   |
| Identity          | Secret links with roles. Enough for a trial                                                                 | Recovery of a lost owner link: today there is none                                 |
| Hosting           | Prepared for Vercel and Neon, **never run there**                                                           | A plan that allows commercial use                                                  |
| Operations        | Log of problems, health address, check of the settings, takedown script, written recovery steps             | An alarm, automatic backups outside the provider, a tried restore on the real host |
| Security          | Reviewed by its author and tests ([SECURITY.md](SECURITY.md))                                               | A look by somebody else                                                            |
| Legal             | A plain privacy page and a rule on what does not belong here                                                | An operator with an address; terms; a check by a professional                      |
| Quality           | Tests in three browser engines on one computer                                                              | Real iPhones and Android phones; a real screen reader                              |
| Knowing its users | Nothing is measured, by choice                                                                              | Conversations with organizers                                                      |

**Which identity a first product needs.** _Hypothesis:_ links are the right start. An organizer is running within a
minute, helpers need no account, and there are no passwords to lose. What links cannot do is
bring back a lost one, or carry a subscription. So accounts come when the first of these is true: people pay, or lost
links turn up in a trial. They should then be optional, by a sign-in link sent by email, and only for owners.

## 2. For whom, and why them

_Hypotheses, to be tested in conversations:_

- **First users:** volunteers who run a club, school, company or hall tournament of 8 to 64 teams with a spreadsheet and a chat
  group.
- **What brings them:** the public page. Every tournament shows its players and parents Podium, and some of them organize too.
- **What makes them stay:** the next edition. That is why "Start again with these teams" exists.
- **What sets it apart:** 53 real competition formats with their sources, formats of any shape, and no account or app for anybody.

What others offer (_facts_ from their price pages on 2026-12-27; Challonge, Toornament, LeagueRepublic and
TournamentSoftware could not be read, so nothing is said about them):

| Service                                         | Free                                              | Paid                                                                              |
| ----------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------- |
| [Tournify](https://www.tournifyapp.com/pricing) | Up to 8 teams, with a live website                | Per event: €40 up to 60 teams, €120 without limit. New prices from 1 January 2027 |
| Playpass                                        | 1 live schedule, 1 manager, 64 teams              | A month: ₹341 (3 managers), ₹720 (10 managers), ₹3,800                            |
| CricHeroes                                      | Cricket only; tools for organizers linked as free | A PRO membership; no price on the page                                            |

What follows for Podium: helpers and own branding are things others charge for, and paying **per event** is known in this market.
Whether anybody would pay for Podium is an _assumption_. **No payments, plans or locked features are built, on purpose.**

## 3. Hosting at ₹0

_Facts_ from the providers' pages on 2026-12-27. "Not found" means not found on the pages read, and is not a permission.

| Service                                                          | Commercial use                                                      | Free allowance a month                                         | Sleeps, or data at risk                                                             | Over the limit                              | Card                        | Work to move there    | Good for                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------- | --------------------- | ------------------------- |
| [Vercel Hobby](https://vercel.com/legal/terms) (site)            | **No:** "personal or non-commercial use"                            | 100 GB, 1M calls, 4 CPU-hours, 360 GB-hours; own domain, HTTPS | No sleep                                                                            | Paused, usually 30 days, not back by itself | Not stated                  | None, it is prepared  | A non-commercial trial    |
| [Neon Free](https://neon.com/docs/introduction/plans) (database) | Not found                                                           | 100 compute-hours, 1 GB stored, 5 GB out                       | Sleeps after 5 minutes; 6 hours of history, 1 snapshot                              | Stops until next month, data kept           | No                          | None, it is prepared  | A trial, with own backups |
| Netlify Free (site)                                              | No ban found in the part read                                       | 300 credits; 1 GB out costs 20                                 | No sleep stated                                                                     | Not checked                                 | Not stated                  | Small, untested       | A trial; check the terms  |
| Cloudflare Workers (site, D1 database)                           | Not found; card data is forbidden on free services                  | 100,000 requests a day, **10 ms of processor each**, 5 GB      | No sleep                                                                            | Errors until the next day                   | Not stated                  | Large                 | Not now                   |
| Render Free                                                      | Not found                                                           | 750 hours; own domain, HTTPS                                   | Sleeps after 15 minutes, about 1 minute to wake; **database deleted after 30 days** | Stops                                       | Not stated                  | Small                 | Demonstrations only       |
| Supabase Free (database)                                         | Not found                                                           | 500 MB stored, 5 GB out                                        | **Paused after a week without use**; no automatic backups                           | Not checked                                 | Not stated                  | Small                 | A trial, second choice    |
| Oracle Always Free (own server)                                  | Not found; meant for "small-scale applications or proof-of-concept" | Two small servers, 200 GB                                      | Idle servers may be taken back                                                      | Not checked                                 | Not found: the page refused | Large, you run it all | Not now                   |

**Conclusion.** No option found is free, reliable **and** clearly allowed for a business. Free plans are for a trial, not
production. So go in steps:

1. **Trial, ₹0:** Vercel Hobby and Neon Free. No fees, sponsors or advertising of any kind.
2. **Before the first rupee,** or an event run for money: a plan that allows it. The cheapest route that needs no new code is
   Vercel Pro at $20 a month, with Neon still free or paid by use ($0.106 per compute-hour). It breaks the ₹0 rule, so it is
   your decision, and nothing here depends on it before then.
3. **Free to leave:** Podium needs only Node and PostgreSQL, so another host can take over.

## 4. What to build, in order

P0 blocks a trial with invited clubs, P1 a public start, P2 income, P3 can wait.

| Rank | Task                                                                      | Why                                                          | State                                              |
| ---- | ------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------- |
| P0   | Helpers with their own links and roles                                    | One shared master key is not safe with volunteers            | **Built**                                          |
| P0   | Backup file and restore for organizers                                    | A trial on a free host must not be able to lose a tournament | **Built**                                          |
| P0   | Invited people only; contact on the page; removal after a complaint       | The operator must be able to keep control                    | **Built**, needs your contact                      |
| P0   | First deployment, a restore tried there, a day of matches on real phones  | Nothing has run outside one computer                         | Needs your accounts and approval                   |
| P1   | Sign-up by teams                                                          | Typing in names is the organizer's first chore               | **Built**                                          |
| P1   | Next edition with the same teams                                          | The reason to come back                                      | **Built**                                          |
| P1   | Recovery of a lost owner link                                             | The first support case to expect                             | Open: needs an email service, so your choice       |
| P1   | Alarm and automatic backup to another place                               | Somebody has to notice at night                              | Open: after the first deployment                   |
| P1   | Terms and privacy checked; Next.js 16 and Prisma 7                        | Strangers; support of the packages                           | Open                                               |
| P2   | Optional accounts for owners; own logo and colours; print and QR sheets   | What others charge for                                       | Open: after the trial has shown it                 |
| P2   | Payment per event                                                         | Income                                                       | Open: only with buyers, a business and a paid host |
| P3   | Clubs with many tournaments, player statistics, several languages, an app | Growth                                                       | Open                                               |

**The four stages**

- **Smallest safe invited trial:** all P0. Three to five clubs you know, no money.
- **Smallest credible public start:** plus all P1.
- **Smallest commercial product:** plus the first two P2 rows and section 5.
- **Full platform:** P3, only for what paying users ask for.

## 5. The first commercial product

- **For** the volunteer who runs one or two tournaments a year. **Promise:** from a list of teams to a live page in ten
  minutes, and nobody else has to install or sign up for anything.
- **In it:** everything built today, owner accounts that are optional, recovery by email, own logo and colours on the public page, and
  print sheets.
- **Not in it:** entry fees of teams, chat, statistics, an app, selling data, advertising.
- **Free forever** (_assumption:_ this is what spreads it): a whole tournament with its public page.
  **Paid, per event** (_assumption_): own branding and larger events. Fix no price before ten organizers were asked.
- **Ready to sell when:** the host allows it; restore was tried on it in the last month; terms and privacy were checked; an alarm
  reaches a person; support has an address and a promised time to answer.

## 6. Phases

Effort is for one experienced developer and is a guess, not a promise.

| Phase                | Outcome and value                    | Removes                | Work and tests                                                                                                     | Effort       | Needs first           | You decide                        |
| -------------------- | ------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------ | --------------------- | --------------------------------- |
| 6B Release candidate | Phase 6A in `main`, tested on GitHub | Only one computer      | Pull request, its CI, merge                                                                                        | 1 day        | This branch           | Push and merge                    |
| 7 Invited trial      | Real clubs run real events           | Nothing known of users | Deploy with `CREATE_CODE`; `check:live`; restore tried; real iPhone and Android; notes from each organizer         | 1 to 2 weeks | 6B                    | Accounts, contact, whom to invite |
| 8 Fit for strangers  | Anybody can use it, and get back in  | Lost links, no alarm   | Recovery by email, alarm, automatic backup, Next.js 16, Prisma 7; full browser runs one at a time                  | 2 to 4 weeks | What the trial showed | Email service, legal check        |
| 9 Public start       | Open sign-up                         | Invited only           | Take away `CREATE_CODE`; load test of a match day; help pages; support address                                     | 1 to 2 weeks | 8                     | Paid host or stay non-commercial  |
| 10 Income            | The first paid event                 | No income              | Accounts, branding, payment per event at a provider that keeps the card data; tests of refunds and failed payments | 3 to 6 weeks | Ten organizers asked  | Price, business, tax advice       |

**What the trial has to answer:** Did the organizer finish the setup alone? Did helpers enter results on their phones? Did
anybody lose a link? Would they use it again, and what did they use before? Ask them; do not add tracking.

## 7. Decisions only you can take

1. **Who runs it?** A name and an email address of its own for the privacy page (`OPERATOR_NAME`, `OPERATOR_CONTACT`).
2. **Is the trial free of any money?** If a club charges entry or has sponsors, ask Vercel in writing first.
3. **Push, pull request, merge, deployment:** each needs your word.
4. **Later:** when to pay for a host; who checks terms and privacy, above all where names of children appear.
