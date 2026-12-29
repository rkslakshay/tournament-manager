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
| Identity          | Secret links with roles. A lost owner link can be mailed to oneself beforehand, or replaced by the operator | Getting back in without asking anybody                                             |
| Hosting           | Production build and every workflow tried on PostgreSQL 17 on one computer. **Never run on Vercel or Neon** | A plan that allows commercial use                                                  |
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

Nobody has been invited yet.

1. **Invite.** Say plainly: this is a trial, it is free, keep a paper list of results as well. Agree a date and who enters results.
2. **Welcome,** 20 minutes with each organizer: send the invite code, let them create the tournament themselves and only watch.
   Before going on they mail the admin link to themselves and make one helper.
3. **Test event,** a week before the real one: 4 made-up teams, sign-up opened, one helper on a phone, results to the end, a
   backup downloaded and restored, then removed.
4. **Match day.** `check:live` in the morning, a backup before the first match. You are reachable; change nothing on the site.
5. **Ask the organizer** within two days: What did you do before? Where did you get stuck? What did helpers ask? Did you go back to
   paper, and when? Will you use it for the next one? What would have to be there first?
6. **Ask five spectators:** How did you get to the page? Did you find your team at once? Was the result there when you looked?
7. **Support.** One address, `OPERATOR_CONTACT`. Answer within an hour on a match day, otherwise within a day. Write down each question:
   the same one twice is a fault of the product.
8. **Data.** Teams that sign up give a name and nothing else. Podium deletes nothing by itself. 30 days after the last match
   ask the organizer: keep it public or remove it. Without an answer in 30 more days, send the backup and remove it.
   Dumps of the database are deleted after 90 days.
9. **Leaving.** The backup file and the CSV tables are theirs at any time; **Remove tournament** deletes the rest at once.
   Backups of the database still hold it until they are deleted.

| If this happens in the trial            | First                                                       | Then                                                                                           |
| --------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The site is down                        | Organizers go on on paper; `check:live`, logs               | [If something goes wrong](DEPLOYMENT.md#if-something-goes-wrong); enter the results afterwards |
| A wrong result                          | The organizer corrects it; the history shows who entered it | Stop that helper's link if it was not a mistake                                                |
| An admin link reached a stranger        | **Replace admin link** at once                              | Look through the history; restore the last backup if needed                                    |
| An admin link is lost                   | Make sure who asks                                          | [New admin link](DEPLOYMENT.md#lost-or-leaked-admin-link)                                      |
| Something offensive or private is shown | Take it down within the hour                                | Tell the organizer; for personal data ask a professional what the law requires                 |
| Results are gone                        | Stop the site, change nothing                               | [Recovery](DEPLOYMENT.md#recovery)                                                             |

**Stop the trial** if a saved result is lost, if somebody gets in without a link, or if two events in a row went back to paper.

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
| 6B Release candidate | Checked production build; ways back in after a lost link | Hosting build unproven | Done on 2026-12-27, except: pull request, its CI, merge                                                            | 1 day        | This branch           | Push and merge                    |
| 7 Invited trial      | Real clubs run real events                               | Nothing known of users | Deploy with `CREATE_CODE`; `check:live`; restore tried; real iPhone and Android; notes from each organizer         | 1 to 2 weeks | 6B                    | Accounts, contact, whom to invite |
| 8 Fit for strangers  | Anybody can use it, and get back in                      | Lost links, no alarm   | Recovery by email, alarm, automatic backup, Next.js 16, Prisma 7; full browser runs one at a time                  | 2 to 4 weeks | What the trial showed | Email service, legal check        |
| 9 Public start       | Open sign-up                                             | Invited only           | Take away `CREATE_CODE`; load test of a match day; help pages; support address                                     | 1 to 2 weeks | 8                     | Paid host or stay non-commercial  |
| 10 Income            | The first paid event                                     | No income              | Accounts, branding, payment per event at a provider that keeps the card data; tests of refunds and failed payments | 3 to 6 weeks | Ten organizers asked  | Price, business, tax advice       |

## 7. Decisions only you can take

1. **Who runs it?** A name and an email address of its own for the privacy page (`OPERATOR_NAME`, `OPERATOR_CONTACT`).
2. **Is the trial free of any money?** If a club charges entry or has sponsors, ask Vercel in writing first.
3. **Push, pull request, merge, deployment:** each needs your word.
4. **Later:** when to pay for a host; who checks terms and privacy, above all where names of children appear.
