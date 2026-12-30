# From a free tool to a product

Written on 2026-12-27, hosting on 2026-12-30. Each statement is one of three kinds, and says which:

- **Fact:** measured here, or read on the provider's own page on that day.
- **Hypothesis:** reasonable, with the reason given, but not tested.
- **Assumption:** nobody has checked it yet. No organizer outside this project has used Podium, so there is no
  evidence of demand, price or retention.

## 1. Where it stands

| Area              | State                                                                                                              | What is missing for strangers                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Product           | Create, sign-up, draw, schedule, results, tables, brackets, live public page, helpers, backup, next edition        | Undoing a start; times for later Swiss rounds; several languages                   |
| Identity          | Secret links with roles. A lost owner link can be mailed to oneself beforehand, or replaced by the operator        | Getting back in without asking anybody                                             |
| Hosting           | Production build and every workflow tried on PostgreSQL 17 and 18 on one computer. **Never run on Vercel or Neon** | A plan that allows commercial use                                                  |
| Operations        | Log of problems, health address, check of the settings, takedown script, written recovery steps                    | An alarm, automatic backups outside the provider, a tried restore on the real host |
| Security          | Reviewed by its author and tests ([SECURITY.md](SECURITY.md))                                                      | A look by somebody else                                                            |
| Legal             | A plain privacy page and a rule on what does not belong here                                                       | An operator with an address; terms; a check by a professional                      |
| Quality           | Tests in three browser engines on one computer                                                                     | Real iPhones and Android phones; a real screen reader                              |
| Knowing its users | Nothing is measured, by choice                                                                                     | Conversations with organizers                                                      |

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

_Facts_ from the providers' own pages, read on 2026-12-30 unless a row says otherwise. **None was tried with an account.** "Unverified" means that the
pages read say nothing about it, which is not a permission.

| Option                                                                                                                                                                         | Business use                                                                              | Free each month                                                                                   | Sleep, limits and data                                                                                                                                                  | At the limit                                                  | Card                                                                                             | Fit for Podium                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| [Vercel Hobby](https://vercel.com/legal/terms) (site)                                                                                                                          | **No:** "personal or non-commercial use"                                                  | [100 GB, 1M calls, 4 CPU-hours, 360 GB-hours](https://vercel.com/docs/limits/fair-use-guidelines) | No sleep. May be removed without notice. Trains AI with code and logs unless you decline                                                                                | Paused, usually for 30 days, and does not come back by itself | Unverified                                                                                       | **Pilot: yes, first choice.** Everything is prepared for it                 |
| [Neon Free](https://neon.com/docs/introduction/plans) (database)                                                                                                               | Unverified: the plan is for "prototypes, side projects, and small teams"                  | 100 compute-hours, 1 GB stored, 5 GB out                                                          | Sleeps after 5 minutes. 6 hours of history, 1 snapshot                                                                                                                  | Stops until next month, data kept                             | No                                                                                               | **Pilot: yes, first choice,** with backups of your own                      |
| [AWS Amplify Basic](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) (site, own PostgreSQL 17)                                                               | Unverified: no ban found; meant for "prototypes and first apps", Pro ($20) for production | 100 GB, 1M requests, 5 CPU-hours **including builds**, 100 database hours, 1 GB                   | Requests end after 60 s, so live pages reconnect each minute. Its database pauses after 7 quiet days and has no history. New since November 2026. Mumbai, not Singapore | Paused until next month, "never costs you anything"           | [No](https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/) | **Second choice.** With Neon as database probably without new code; untried |
| [Railway Free](https://docs.railway.com/reference/pricing/free-trial) (site and database)                                                                                      | Unverified                                                                                | $5 of use, 0.5 GB of memory for each service, 0.5 GB stored                                       | Sleeps after 5 to 10 quiet minutes; region not yours to choose                                                                                                          | Stops until next month, data kept                             | No                                                                                               | Third choice; the memory is tight; untried                                  |
| [Netlify Free](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) (site)                                 | Unverified                                                                                | 300 credits: a release costs 15, 1 GB out 20 (read 2026-12-27)                                    | One project over the limit pauses all                                                                                                                                   | Paused, "never charged"                                       | Unverified                                                                                       | Possible, untried; a busy event uses it up                                  |
| [Supabase Free](https://supabase.com/pricing) (database)                                                                                                                       | Unverified                                                                                | 500 MB stored, 5 GB out (read 2026-12-27)                                                         | **Paused after a week without use;** no automatic backups                                                                                                               | Unverified                                                    | Unverified                                                                                       | If Neon should fall away                                                    |
| [Render Free](https://render.com/docs/free)                                                                                                                                    | Unverified; "do not use them for production"                                              | 750 hours                                                                                         | Sleeps after 15 minutes, a minute to wake. **Database gone after 30 days**                                                                                              | Stops                                                         | Not needed                                                                                       | Demonstration only                                                          |
| Cloudflare Workers                                                                                                                                                             | Unverified                                                                                | 100,000 requests a day, 10 ms of processor each (read 2026-12-27)                                 | No sleep                                                                                                                                                                | Errors until the next day                                     | Unverified                                                                                       | No: large rewrite                                                           |
| [Fly.io](https://fly.io/docs/about/pricing/), [Northflank](https://northflank.com/pricing), [Oracle Free](https://www.oracle.com/cloud/free/faq/)                              | Not checked                                                                               | –                                                                                                 | Fly moves to a billed plan by itself past $5                                                                                                                            | **Can cost money** (Fly)                                      | **Needed**                                                                                       | No: against the ₹0 rule                                                     |
| Your own computer with a [Cloudflare quick tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) | "For testing and development"                                                             | 200 requests at once                                                                              | No live connections; a new address each time                                                                                                                            | Refused                                                       | No account                                                                                       | Demonstration only                                                          |
| Your own computer with [Tailscale Funnel](https://tailscale.com/kb/1223/funnel)                                                                                                | **No:** the free plan is for "non-commercial use"                                         | Bandwidth limited, amount not stated                                                              | Beta. Gone whenever the computer sleeps, restarts or loses its Wi-Fi                                                                                                    | –                                                             | Unverified                                                                                       | No: this computer crashed twice on 2026-12-27                               |

**Is a club tournament "non-commercial"?** Somebody of Vercel answered an organizer of a community chess tournament, with local sponsors
and voluntary gifts for the prizes: "If this is a community event and you're not really making money from the site, then it should be fine!"
([forum, April 2026](https://community.vercel.com/t/clarification-on-commercial-use-for-a-community-chess-tournament-project-rexher-cup-5/39083)).
That is an opinion in a forum, not the contract. Two newer questions, about [donations](https://community.vercel.com/t/is-a-support-the-project-donation-button-allowed-on-the-hobby-plan/1000000316) and
[a club that shares its costs](https://community.vercel.com/t/hobby-plan-eligibility-for-a-non-profit-badminton-club/51018), have no answer from Vercel (2026-12-30). So: free events of volunteers, and nobody pays you.

**Where the data is:** with the guide's settings, site and database in Singapore. Neon belongs to Databricks; both companies are in
the United States. Which law that touches for your clubs: _unverified_, ask a professional before a public start.

**Conclusion.** No option found is free, reliable **and** clearly allowed for a business. For the pilot that is no obstacle:

1. **Pilot, ₹0:** Vercel Hobby and Neon Free. If Vercel should say no or pause the site: Amplify Basic with the same Neon database, after a
   rehearsal of its own.
2. **Before the first rupee,** or an event run for money: a plan that allows it in writing. Without new code that is Vercel Pro at
   $20 a month. It breaks the ₹0 rule, so it is your decision. Ask AWS first whether Basic may be used: that could keep it at ₹0.
3. **Free to leave:** Podium needs only Node and PostgreSQL.

## 4. What to build, in order

P0 blocks a trial with invited clubs, P1 a public start, P2 income, P3 can wait.

| Rank | Task                                                                      | Why                                                          | State                                                                                                                    |
| ---- | ------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| P0   | Helpers with their own links and roles                                    | One shared master key is not safe with volunteers            | **Built**                                                                                                                |
| P0   | Backup file and restore for organizers                                    | A trial on a free host must not be able to lose a tournament | **Built**                                                                                                                |
| P0   | Invited people only; contact on the page; removal after a complaint       | The operator must be able to keep control                    | **Built**, needs your contact                                                                                            |
| P0   | First deployment, a restore tried there, a day of matches on real phones  | Nothing has run outside one computer                         | Needs your accounts and approval                                                                                         |
| P1   | Sign-up by teams                                                          | Typing in names is the organizer's first chore               | **Built**                                                                                                                |
| P1   | Next edition with the same teams                                          | The reason to come back                                      | **Built**                                                                                                                |
| P1   | Recovery of a lost owner link                                             | The first support case to expect                             | **Built** for a trial: mail it to yourself, or ask the operator. By email without a person: open, needs an email service |
| P1   | Alarm and automatic backup to another place                               | Somebody has to notice at night                              | Open: after the first deployment                                                                                         |
| P1   | Terms and privacy checked; Next.js 16 and Prisma 7                        | Strangers; support of the packages                           | Open                                                                                                                     |
| P2   | Optional accounts for owners; own logo and colours; print and QR sheets   | What others charge for                                       | Open: after the trial has shown it                                                                                       |
| P2   | Payment per event                                                         | Income                                                       | Open: only with buyers, a business and a paid host                                                                       |
| P3   | Clubs with many tournaments, player statistics, several languages, an app | Growth                                                       | Open                                                                                                                     |

**Afterwards,** the full platform (P3): only for what paying users ask for.

### Three gates

Each gate is passed when every line of "Passed when" is true, not when the software is finished. The numbers are chosen
beforehand so that nobody can move them later; they are judgement, not taken from research.

|                          | 1. Invited trial                                                                                                                  | 2. Public start                                                                                                    | 3. Commercial                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| **For**                  | 3 to 5 organizers you know, 8 to 32 teams each                                                                                    | Any volunteer organizer                                                                                            | Organizers who pay for an event                                                                         |
| **Must have**            | All P0 (built, except the first deployment)                                                                                       | All P1, help pages                                                                                                 | Optional accounts, branding, payment per event, invoices                                                |
| **Security**             | `CREATE_CODE` set; each helper a link of their own; backups kept private                                                          | A look by somebody outside; protected `main`; an alarm                                                             | Card data only at the payment provider; two-step sign-in for whoever runs it; a written plan for a leak |
| **Who runs it**          | You, by hand, reachable while a match is on                                                                                       | You, with an address and a promised time to answer                                                                 | A business with a second person who can restore                                                         |
| **Limits of free hosts** | No money of any kind (Vercel). 100 database hours a month: about 400 hours of use at the smallest size. History of 6 hours        | The same: still non-commercial, and one busy day can use up a month                                                | Free Vercel is forbidden                                                                                |
| **Cost a month**         | ₹0                                                                                                                                | ₹0, or a domain if wanted                                                                                          | From $20 for Vercel, plus the database by use, plus payment fees                                        |
| **Law and privacy**      | Your name and contact shown; organizers told what is public; no names of children without their club's consent                    | Terms and privacy page checked by a professional                                                                   | Also tax, consumer and refund rules, contracts with providers                                           |
| **Learn from people**    | The questions below, from every organizer                                                                                         | At least 3 organizers from the trial play a second event                                                           | At least 10 asked about a price, at least 3 pay                                                         |
| **Passed when**          | `check:live` all ok; one backup restored from the live site; a whole test event on a real iPhone and Android phone; contact shown | 3 real events finished; no result lost; every problem answered the same day; 4 of 5 organizers set up without help | Paid host running for a month; restore tried on it; refund tried; support time kept for a month         |

### The trial, step by step

Who can take part, what to send them, each day, support, data, incidents and when to stop: [PILOT.md](PILOT.md).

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

| Phase                | Outcome and value                                        | Removes                | Work and tests                                                                                                     | Effort       | Needs first           | You decide                        |
| -------------------- | -------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------ | --------------------- | --------------------------------- |
| 6B Release candidate | Checked production build; ways back in after a lost link | Hosting build unproven | Done: merged on 2026-12-30                                                                                         | 1 day        | –                     | –                                 |
| 7 Invited trial      | Real clubs run real events                               | Nothing known of users | Deploy with `CREATE_CODE`; `check:live`; restore tried; real iPhone and Android; notes from each organizer         | 1 to 2 weeks | 6B                    | Accounts, contact, whom to invite |
| 8 Fit for strangers  | Anybody can use it, and get back in                      | Lost links, no alarm   | Recovery by email, alarm, automatic backup, Next.js 16, Prisma 7; full browser runs one at a time                  | 2 to 4 weeks | What the trial showed | Email service, legal check        |
| 9 Public start       | Open sign-up                                             | Invited only           | Take away `CREATE_CODE`; load test of a match day; help pages; support address                                     | 1 to 2 weeks | 8                     | Paid host or stay non-commercial  |
| 10 Income            | The first paid event                                     | No income              | Accounts, branding, payment per event at a provider that keeps the card data; tests of refunds and failed payments | 3 to 6 weeks | Ten organizers asked  | Price, business, tax advice       |

## 7. Decisions only you can take

1. **Who runs it?** A name and an email address of its own for the privacy page (`OPERATOR_NAME`, `OPERATOR_CONTACT`).
2. **Is the trial free of any money?** If a club charges entry or has sponsors, ask Vercel in writing first.
3. **Every deployment, and every change of `main`,** needs your word.
4. **Later:** when to pay for a host; who checks terms and privacy, above all where names of children appear.
