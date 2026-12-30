# Visual changelog

Every picture is the running app with demo data, taken by `npm run screenshots` (`error.png` is from
`npm run inspection`). The pictures were taken on 2026-12-24, before **Remove tournament** on the admin page and **Privacy and
contact** at the bottom of every page were added; those two are not in them. Nor are the screens of 2026-12-27: **Helpers**, **Sign-up** and **Backup and next edition** on
the admin page, **Take part** on the public page, and **Restore from a backup file**.

## See it yourself

```powershell
npm run dev
```

Open http://localhost:3000. To load the demos and print their admin links, run this in a second
window:

```powershell
npm run db:seed
```

Loading them again resets the demos and replaces their admin links.

### See the movement

Pictures cannot show it. With "reduce motion" off in the settings of the computer:

| What               | How                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| Landing page       | Reload http://localhost:3000, then scroll down slowly                                                   |
| Dashboard          | Open an admin link once, press **Dashboard**, then **Running** and **All**                              |
| Creating           | **Create tournament**, **Start from scratch**, press **Next** with nothing filled in; fill in; **Next** |
| Standings          | Public page of `demo-league` next to its admin page; save a result that changes the order               |
| Bracket            | The same with `demo-cup`: the light runs from the match to the next one                                 |
| Champion           | Save the last result of a cup while its public page is open                                             |
| Theme              | The moon or sun at the top                                                                              |
| Phone menu, rounds | A window narrower than 640 px: the menu button; on a bracket, the names of the rounds                   |

### Five-minute walkthrough

1. Open the admin link printed for `demo-league`. Only the 8 matches still to play are listed, with
   court and time.
2. Open http://localhost:3000/t/demo-league in a second window next to it.
3. In the admin window type a score and press **Save**. The table in the other window changes by
   itself.
4. Press **Finished**, then **Clear…** on that match, and confirm. The points disappear again.
5. Open **Teams: names, points, withdrawals** (on a phone, press **Teams** first) and rename a team. The public page follows.
6. On the public page open **Fixtures** and choose a team under **Show**.
7. Go to the home page: the league is under **Your tournaments**.
8. Press **Create tournament**, then **Start from scratch**, and make your own: name, format, review, then paste some teams.

## Phase 14: visual review (2026-12-23)

| Screen            | What changed after the review                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| Dashboard         | Live matches in a row of their own; an honest message when tournaments cannot load                               |
| Templates         | Cards with a drawing of the stages instead of a plain list                                                       |
| Tournament header | White floodlight instead of olive; thinner court lines; bluer band in the dark theme                             |
| Live now          | The match fills the panel                                                                                        |
| Brackets          | One size control for all parts of a double elimination                                                           |
| Tables on phones  | Points always in view at 320 px; Swiss and cricket tables leave out P there                                      |
| Everywhere        | One gold arrow for what folds; quieter filters in the dark theme; links side by side at the foot of a phone page |

## Phase 14: premium redesign (2026-12-23)

Pictures with the same name now show the new design. The rules are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

| Screen       | What to look at                                                     | Picture                                                                                                                                         |
| ------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing page | The stadium by day and at night; enter a result and the table moves | [light](screenshots/home.png), [dark](screenshots/home-dark.png), [whole page](screenshots/home-full.png), [phone](screenshots/home-mobile.png) |
| Dashboard    | New: progress, live matches, what waits for the organizer           | [light](screenshots/dashboard.png), [dark](screenshots/dashboard-dark.png), [phone](screenshots/dashboard-mobile.png)                           |
| Creating     | Steps, format cards                                                 | [format](screenshots/create.png), [designer](screenshots/designer.png)                                                                          |
| Admin        | Compact result rows with crests, one main action                    | [desktop](screenshots/admin.png), [phone](screenshots/admin-mobile.png)                                                                         |
| Public pages | Tables, bracket with zoom and gold lines                            | [table](screenshots/standings.png), [bracket](screenshots/bracket.png), [dark](screenshots/dark-mode.png), [phone](screenshots/mobile.png)      |

## Phase 11: accuracy and first trial (2026-12-21)

All pictures below were taken again on the Phase 11 code. Pictures of Phase 10 with the same name are replaced.

| #   | Screen                        | What to look at                                                                          | Picture                                                                                                                                                                                                                                                     |
| --- | ----------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Landing page                  | Official logo, unchanged                                                                 | [desktop](screenshots/home.png), [phone](screenshots/home-mobile.png)                                                                                                                                                                                       |
| 2   | Create                        | Four ways to start                                                                       | [desktop](screenshots/start.png), [phone](screenshots/start-mobile.png)                                                                                                                                                                                     |
| 3   | Library                       | Two labels per card: what was reviewed, and how close Podium plays it; the edition       | [desktop](screenshots/competitions.png), [phone](screenshots/competitions-mobile.png)                                                                                                                                                                       |
| 4   | Official regulations reviewed | The Hundred: "Edition", both labels with their meaning, 8 matches each                   | [desktop](screenshots/competition.png), [phone](screenshots/competition-mobile.png)                                                                                                                                                                         |
| 5   | Partially verified            | IPL: 14 matches each, "Close in Podium", which opponents come twice                      | [desktop](screenshots/competition-partial.png), [phone](screenshots/competition-partial-mobile.png)                                                                                                                                                         |
| 6   | Imported format               | Where it comes from and what was changed                                                 | [desktop](screenshots/imported-format.png), [phone](screenshots/imported-format-mobile.png)                                                                                                                                                                 |
| 7   | Customization                 | Points changed, listed as a change                                                       | [desktop](screenshots/import-designer.png), [phone](screenshots/import-designer-mobile.png)                                                                                                                                                                 |
| 8   | Final preview                 | Everything before anything is created                                                    | [desktop](screenshots/import-review.png), [phone](screenshots/import-review-mobile.png)                                                                                                                                                                     |
| 9   | Live standings                | 8 matches each, places for the Final and Eliminator marked                               | [desktop](screenshots/imported-tournament.png), [phone](screenshots/imported-tournament-mobile.png)                                                                                                                                                         |
| 10  | Bracket and progression       | Eliminator played, the Final waits for its winner                                        | [desktop](screenshots/imported-bracket.png), [phone](screenshots/imported-bracket-mobile.png)                                                                                                                                                               |
| 11  | Result entry and history      | Overs and all out; the history of changes; the format kept as a template after the start | [entry](screenshots/cricket-result.png), [entry, phone](screenshots/cricket-result-mobile.png), [history](screenshots/imported-history.png), [history, phone](screenshots/imported-history-mobile.png), [correction, phone](screenshots/history-mobile.png) |
| 12  | Phone layouts                 | All of the above at phone size; the designer as a list                                   | [designer](screenshots/designer-mobile.png), [admin](screenshots/admin-mobile.png), [bracket](screenshots/bracket-mobile.png)                                                                                                                               |

"16.4 ov" in The Hundred is its 100 balls written as six-ball overs; sets of five balls are not supported.

## Phase 10: logo and real competitions (2026-12-21)

| Screen                 | What to look at                                   | Picture                                                                                                        |
| ---------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Landing page           | The complete official logo                        | [desktop](screenshots/home.png), [phone](screenshots/home-mobile.png), [whole page](screenshots/home-full.png) |
| Top of every page      | Horizontal logo                                   | [header](screenshots/logo-navbar.png)                                                                          |
| Icons                  | Compact logo at 16, 32, 48 and 128 pixels         | [sizes](screenshots/logo-compact.png)                                                                          |
| Create                 | Four ways to start                                | [desktop](screenshots/start.png), [phone](screenshots/start-mobile.png)                                        |
| Library                | Suggestions, then all competitions by sport       | [desktop](screenshots/competitions.png), [phone](screenshots/competitions-mobile.png)                          |
| Search and filters     | "cup", region World                               | [desktop](screenshots/competitions-filtered.png), [phone](screenshots/competitions-filtered-mobile.png)        |
| A verified competition | Stages, rules, differences, sources               | [desktop](screenshots/competition.png), [phone](screenshots/competition-mobile.png)                            |
| A partly verified one  | What is not confirmed, and what Podium filled in  | [desktop](screenshots/competition-partial.png), [phone](screenshots/competition-partial-mobile.png)            |
| Import, step 1         | Where the format comes from                       | [desktop](screenshots/import-basics.png), [phone](screenshots/import-basics-mobile.png)                        |
| Import, step 2         | Everything can be changed, and changes are listed | [desktop](screenshots/import-designer.png), [phone](screenshots/import-designer-mobile.png)                    |
| Import, step 3         | The whole format before anything is created       | [desktop](screenshots/import-review.png), [phone](screenshots/import-review-mobile.png)                        |
| The tournament         | Table with the imported points and net run rate   | [desktop](screenshots/imported-tournament.png), [phone](screenshots/imported-tournament-mobile.png)            |
| Its format             | "Based on", with the changes                      | [desktop](screenshots/imported-format.png), [phone](screenshots/imported-format-mobile.png)                    |

Try it: **Create tournament**, **Choose a real-world league or competition**, search "hundred", **Use this format**.

## Phase 9: release quality (2026-12-20)

| Screen          | Before                      | Now                                            | Picture                                                                                   |
| --------------- | --------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Cricket table   | Run difference only         | Net run rate                                   | [desktop](screenshots/net-run-rate.png), [phone](screenshots/net-run-rate-mobile.png)     |
| Cricket result  | Two scores                  | Scores, overs and all out                      | [desktop](screenshots/cricket-result.png), [phone](screenshots/cricket-result-mobile.png) |
| Admin, phone    | One very long page          | Five sections, one at a time                   | [results](inspection/mobile/10-admin-dashboard.png)                                       |
| Teams           | Names and withdrawal        | Also points taken away or added, with a reason | [phone](screenshots/team-names-mobile.png)                                                |
| History         | None                        | Every change and what it moved                 | [phone](screenshots/history-mobile.png)                                                   |
| Bracket, phone  | Scrolled sideways           | One round at a time                            | [phone](screenshots/bracket-mobile.png)                                                   |
| One team        | List of matches             | Place, form, next match, link to share         | [phone](screenshots/team-fixtures-mobile.png)                                             |
| Designer, phone | Wide diagram                | List of stages that open in place              | [phone](screenshots/designer-mobile.png)                                                  |
| Play-offs       | Names repeated, one per row | Side by side                                   | [desktop](screenshots/custom-bracket.png)                                                 |

## Phase 8 completion (2026-12-20)

| Screen           | Before                                        | Now                                                 | Picture                                                          |
| ---------------- | --------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------- |
| Designer         | Diagram and settings only                     | Each stage also told in a sentence                  | [designer](inspection/desktop/27-designer.png)                   |
| Designer         | Problems as a list                            | The box is marked **Fix**, with a link to the stage | [problem](inspection/desktop/28-designer-problem.png)            |
| Format tab       | Diagram and rules                             | The same sentences for viewers                      | [format](inspection/desktop/25-format-in-pictures-and-words.png) |
| Teams, running   | Names only                                    | **Withdraw…**, and back in                          | [withdraw](inspection/desktop/24-withdraw-team.png)              |
| Teams, desktop   | (during this work) the button on its own line | One button beside the name                          | [names](inspection/desktop/15-edit-team-names.png)               |
| Disabled buttons | Looked pressable                              | Faded                                               | [templates](inspection/desktop/26-ready-made-formats.png)        |

## Podium transformation (2026-12-20)

| Screen       | Now                                                   | Picture                                                                                                                                        |
| ------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing      | Navy court hero with a working shape explorer         | [whole page](screenshots/home-full.png), [phone](screenshots/home-mobile.png)                                                                  |
| Create       | Formats with drawings, sport rules, ready-made shapes | [create](screenshots/create.png), [templates](screenshots/templates.png)                                                                       |
| Designer     | Stages, who goes through, problems explained          | [desktop](screenshots/designer.png), [phone](screenshots/designer-mobile.png)                                                                  |
| Admin        | Two columns, results per set or leg, format changes   | [one score](screenshots/admin.png), [a score per game](screenshots/admin-games.png), [the same on a phone](screenshots/admin-games-mobile.png) |
| Public       | What each place leads to, gold lines, **Format** tab  | [table](screenshots/standings.png), [bracket](screenshots/bracket.png), [format](screenshots/format-tab.png)                                   |
| Replace link | Stops every old admin link                            | [dialog](screenshots/replace-link.png)                                                                                                         |

## Milestone 9: visual inspection (2026-12-20)

All pages, desktop and phone, with a step-by-step walkthrough: [INSPECTION.md](INSPECTION.md).

| Screen       | Before                                   | Now                             |
| ------------ | ---------------------------------------- | ------------------------------- |
| Everywhere   | White on light green, hard to read       | Darker green                    |
| Phone        | Buttons 28–38 px tall, small score boxes | At least 40 px, larger boxes    |
| Clear result | "Result cleared", gone after 5 seconds   | Names the old score and stays   |
| Admin        | No way to make a computer forget         | **Admin access on this device** |

## Milestone 8: match day (2026-12-20)

**What changed and why**

| Screen         | Before                                             | Now                                              |
| -------------- | -------------------------------------------------- | ------------------------------------------------ |
| Admin          | Scroll past all finished matches; no court or time | "To play" first, with court, time and progress   |
| Admin messages | At the top, off screen on a phone                  | Stay in view; confirmations fade after 5 seconds |
| Wrong match    | A saved score could never be removed               | **Clear…**, with a confirmation                  |
| Misspelt team  | Locked after the start                             | **Edit or withdraw teams**, at any time          |
| Swiss draws    | Refused on the admin page (a bug)                  | Accepted                                         |
| Fixtures       | All matches, always                                | Choose one team                                  |
| Home           | Empty right half; no way back to your tournament   | Example table; **Your tournaments**              |
| Database down  | Bare framework error                               | A clear message with **Try again**               |

### Admin

| Desktop                         | Phone                                         |
| ------------------------------- | --------------------------------------------- |
| ![Admin](screenshots/admin.png) | ![Admin, phone](screenshots/admin-mobile.png) |

### Clearing a wrong result

| Desktop                                | Phone                                                |
| -------------------------------------- | ---------------------------------------------------- |
| ![Clear](screenshots/clear-result.png) | ![Clear, phone](screenshots/clear-result-mobile.png) |

### One team's fixtures

| Desktop                                         | Phone                                                         |
| ----------------------------------------------- | ------------------------------------------------------------- |
| ![Team fixtures](screenshots/team-fixtures.png) | ![Team fixtures, phone](screenshots/team-fixtures-mobile.png) |

### Home

| Desktop                                               | Phone                                       |
| ----------------------------------------------------- | ------------------------------------------- |
| ![Your tournaments](screenshots/your-tournaments.png) | ![Home, phone](screenshots/home-mobile.png) |

### Others

| Edit or withdraw teams                    | Create a tournament               |
| ----------------------------------------- | --------------------------------- |
| ![Team names](screenshots/team-names.png) | ![Create](screenshots/create.png) |

| Database unreachable                 | Bracket on a phone                                |
| ------------------------------------ | ------------------------------------------------- |
| ![Error page](screenshots/error.png) | ![Bracket, phone](screenshots/bracket-mobile.png) |

Standings, brackets and dark mode are in the [README](../README.md); a Swiss table is [here](screenshots/swiss.png).

**Working or placeholder?** Everything shown works against the database. The only illustration is the
"Saturday League" table on the home page, which is labelled "Example". There are no placeholder
buttons. Not built: accounts, payments.
