# Visual inspection package (2026-12-24)

Every picture is the running app, taken by `npm run inspection`, which plays one tournament ("Sunday
Cup") through the real screens. Codes are masked.
The pictures were taken on 2026-12-24, before **Remove tournament** on the admin page and **Privacy and
contact** at the bottom of every page were added; those two are not in them.

## The walkthrough, with pictures

Start the app with `npm run dev`, open http://localhost:3000 and follow along. "Golden Baers" is
misspelt on purpose.

| Step | Do this                                                                     | Desktop                                                                                          | Phone                                                                                          |
| ---- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 1    | Home page: press **Create a tournament**, then **Start from scratch**       | [home](inspection/desktop/01-home.png)                                                           | [home](inspection/mobile/01-home.png)                                                          |
| 2    | Name `Sunday Cup`, sport `Football`, **Next**                               | [basics](inspection/desktop/02-create-basics.png)                                                | [basics](inspection/mobile/02-create-basics.png)                                               |
| 3    | Keep **Round robin**, **Next**                                              | [format](inspection/desktop/03-create-format.png)                                                | [format](inspection/mobile/03-create-format.png)                                               |
| 4    | Check the summary, **Create tournament**                                    | [review](inspection/desktop/04-create-review.png)                                                | [review](inspection/mobile/04-create-review.png)                                               |
| 5    | **Copy admin link** and keep it safe, then **Open admin page**              | [link](inspection/desktop/05-save-admin-link.png)                                                | [link](inspection/mobile/05-save-admin-link.png)                                               |
| 6    | Paste Red Lions, Blue Sharks, Green Eagles, Golden Baers, one per line      | [add](inspection/desktop/06-add-teams.png)                                                       | [add](inspection/mobile/06-add-teams.png)                                                      |
| 7    | **Add 4 teams**; check the order and the fixtures preview                   | [teams](inspection/desktop/07-teams-and-preview.png)                                             | [teams](inspection/mobile/07-teams-and-preview.png)                                            |
| 8    | What visitors see before the start                                          | [overview](inspection/desktop/08-overview-before-start.png)                                      | [overview](inspection/mobile/08-overview-before-start.png)                                     |
| 9    | **Start tournament**, then **Start**                                        | [confirm](inspection/desktop/09-confirm-start.png)                                               | [confirm](inspection/mobile/09-confirm-start.png)                                              |
| 10   | Under Schedule choose a time, **Auto-schedule**                             | [dashboard](inspection/desktop/10-admin-dashboard.png)                                           | [dashboard](inspection/mobile/10-admin-dashboard.png)                                          |
| 11   | Type a score, **Save**                                                      | [enter](inspection/desktop/11-enter-result.png), [saved](inspection/desktop/12-result-saved.png) | [enter](inspection/mobile/11-enter-result.png), [saved](inspection/mobile/12-result-saved.png) |
| 12   | Made a mistake? **Finished**, **Clear…**                                    | [ask](inspection/desktop/13-clear-result.png), [done](inspection/desktop/14-result-cleared.png)  | [ask](inspection/mobile/13-clear-result.png), [done](inspection/mobile/14-result-cleared.png)  |
| 13   | **Teams: names, points, withdrawals**: correct Golden Baers to Golden Bears | [names](inspection/desktop/15-edit-team-names.png)                                               | [names](inspection/mobile/15-edit-team-names.png)                                              |
| 14   | **Public page**: standings                                                  | [standings](inspection/desktop/17-overview-and-standings.png)                                    | [standings](inspection/mobile/17-overview-and-standings.png)                                   |
| 15   | **Fixtures**, choose Red Lions under **Show**                               | [one team](inspection/desktop/18-fixtures-one-team.png)                                          | [one team](inspection/mobile/18-fixtures-one-team.png)                                         |
| 16   | On a shared computer: **Remove from this device**                           | [remove](inspection/desktop/16-remove-from-device.png)                                           | [remove](inspection/mobile/16-remove-from-device.png)                                          |

Also: bracket ([desktop](inspection/desktop/19-bracket.png), [phone](inspection/mobile/19-bracket.png)),
Your tournaments ([desktop](inspection/desktop/20-your-tournaments.png),
[phone](inspection/mobile/20-your-tournaments.png)), server problem
([desktop](inspection/desktop/21-error-try-again.png),
[phone](inspection/mobile/21-error-try-again.png)), not found
([desktop](inspection/desktop/22-not-found.png), [phone](inspection/mobile/22-not-found.png)) and no
admin link ([desktop](inspection/desktop/23-admin-link-needed.png),
[phone](inspection/mobile/23-admin-link-needed.png)).

**Designer and withdrawals** (added in the Phase 8 completion):

| What                          | Desktop                                                          | Phone                                                           |
| ----------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------- |
| Ready-made formats            | [formats](inspection/desktop/26-ready-made-formats.png)          | [formats](inspection/mobile/26-ready-made-formats.png)          |
| The designer                  | [designer](inspection/desktop/27-designer.png)                   | [designer](inspection/mobile/27-designer.png)                   |
| A mistake, explained          | [problem](inspection/desktop/28-designer-problem.png)            | [problem](inspection/mobile/28-designer-problem.png)            |
| The format on the public page | [format](inspection/desktop/25-format-in-pictures-and-words.png) | [format](inspection/mobile/25-format-in-pictures-and-words.png) |
| Withdraw a team               | [withdraw](inspection/desktop/24-withdraw-team.png)              | [withdraw](inspection/mobile/24-withdraw-team.png)              |

## Design decisions

- **The next job comes first.** Admin opens on "To play"; finished matches are one click away.
- **Navy and gold.** The rules of the design are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
- **No accounts.** One private link to manage, one public link to follow.
- **Ask only when it matters.** Saving a score is instant. Starting, clearing and resetting ask first.
- **Phone first for scores.** Larger score boxes and buttons on a phone; tables drop the goals columns.

## What still looks unfinished

Reviewed again on all pictures above, desktop and phone.

1. **The landing page's sport table is long** on a phone.
2. **Wide diagrams scroll sideways** on a phone; only the cut-off box hints at it.
3. **Dead space on short pages** (error, not found, admin link needed).
4. **Column heads** P, W, D, L explain themselves only on hover.

## Accessibility and usability

Checked with axe-core (WCAG 2 A and AA rules) on 10 states, light and dark, desktop and phone, and by
measuring every control on a phone.

| Found                                                            | Now                                              |
| ---------------------------------------------------------------- | ------------------------------------------------ |
| White on green buttons had contrast 3.65 (4.5 needed)            | Passes; now navy                                 |
| Grey "Bye" and "Winner of…" 2.63; grey text in dark mode 3.7–4.2 | Passes                                           |
| Phone buttons 28–38 px tall                                      | At least 40 px                                   |
| Fields with 12–14 px text make iPhones zoom in                   | 16 px on phones                                  |
| Enter confirmed "Clear result" and other red dialogs             | Cancel has the focus when something is destroyed |
| The message after clearing vanished after 5 s                    | Stays, and names the old score                   |

`e2e/accessibility.spec.ts` now guards all of it. Automated checks find only part of the problems: **no
screen reader, real phone or person with a disability has tested this.** Match details are still small
(12 px).

## Clearing results and editing names: can they lose data or be abused?

Tried against a running server:

| Attempt                                             | Result                                                     |
| --------------------------------------------------- | ---------------------------------------------------------- |
| No code, or another tournament's code               | Refused (401)                                              |
| Own code on another tournament's match or team      | Refused (404)                                              |
| Clearing a result someone else has just changed     | Refused (409), nothing lost                                |
| Clearing without saying which version of the result | **Was accepted.** Now refused (400)                        |
| Clearing twice                                      | Refused (409)                                              |
| Blank, 5,000-character or duplicate name            | Refused                                                    |
| HTML in a name                                      | Shown as plain text                                        |
| Guessing codes                                      | 120 tries a minute per address; a code has 256 random bits |

**Remaining risks**

- **The history does not cover everything.** **History of changes** on the admin page
  ([desktop](inspection/desktop/29-history.png), [phone](inspection/mobile/29-history.png)) keeps results,
  corrections, cleared results, forfeits, withdrawals and point changes, each with its time and what it
  moved. It shows the latest 200, to organizers only, and cannot undo anything: a cleared score is typed in
  again. New team names, the schedule and the start are not in it, so an old name is gone once the message
  is.
- Clearing an early knockout match also resets later ones. The dialog lists them with their scores; the
  history keeps only how many there were.
- Anyone with the admin link can clear or rename everything. The link is the only lock, and the history says
  what was changed and when, but not **who** did it: there are no accounts.
- Two organizers renaming the same team: the last one wins.
- Names may contain invisible characters, so two can look the same. They are also needed for some
  Indian scripts and emoji, so they are not blocked.

## Shared computers: can someone else open my tournaments?

**Yes, if they use the same browser profile.** The code is remembered there until it is removed. They
can open the tournament, change anything, and copy the link to use elsewhere. A different browser,
Windows account, guest window or device gets "Admin link needed". The public link never contains the code.

**Browser history keeps it too.** The app removes the code from the address bar at once, but Chromium's
history still recorded the full link when tested.

Done now, at no cost:

- **Copy admin link** and **Remove from this device** on the admin page, with a warning about history.
- **Open admin page** after creating no longer puts the code in the history.
- A wrong or old admin link no longer overwrites a good one.

**Since then: "Replace admin link…"** ([picture](screenshots/replace-link.png)) on the admin page makes a new code and stops every old one, so
whatever was left in a history, chat or other computer becomes useless. The new link is shown and must be
confirmed as saved before the old ones stop.

**Still good practice:** on a computer that is not yours, use a guest or private window and close it afterwards.
