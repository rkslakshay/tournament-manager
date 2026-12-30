# Trial tournament checklist

A rehearsal on the **live site** with real people, about 60 to 90 minutes. Do it before any event
that matters. Keep a paper or spreadsheet copy of every score throughout.

**Pass rule:** every item marked **(must)** passes. Write down anything odd, with the time and a
screenshot (hide the address bar if it shows `token=`).

| Date | Site address | Organizer | Phones used | Result |
| ---- | ------------ | --------- | ----------- | ------ |
|      |              |           |             |        |

## 0. Before you start

- [ ] Take a backup (see "Backups" in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)). **(must)**
- [ ] Do not push code to GitHub during the event: every push to `main` redeploys the site.
- [ ] Open the site a few minutes early. The first visit can be slow.
- [ ] Have one organizer laptop, one Android phone, one iPhone, and one phone on mobile data.

## 1. Registration

Type the teams in, or open the sign-up on the **Teams** page and accept each one.

- [ ] Create a **Groups + knockout** tournament: 8 teams, 2 groups, top 2 advance, third-place
      match on, "Ask me, then reset those results".
- [ ] **Copy the admin link and save it in two places.** It is shown once. **(must)**
- [ ] Paste 8 teams, one per line, strongest first. Include a long name and an accented one.
- [ ] Add a duplicate with different capitals: it is refused with a clear message.
- [ ] Remove a team, add it back, and reorder with the arrows on a phone.
- [ ] Open the sign-up, enter one team from a phone, decline it, and close the sign-up: its name was never public.
- [ ] Make a scorekeeper link for one helper and open it on their phone. They can enter results, but not change teams. **(must)**
- [ ] **Read every name aloud.** Spelling can be fixed later, but teams cannot be added or removed
      after the start. **(must)**

## 2. Fixtures

- [ ] The preview looks right, then start. Each group has 4 teams and 6 matches. **(must)**
- [ ] Every team meets each group opponent exactly once.
- [ ] Use **Schedule** with 2 venues and a start time. No team plays twice in the same slot.
- [ ] A phone shows the same kick-off times as the laptop (same time zone). **(must)**

## 3. Result entry

- [ ] **Mark live** on one match: "Live now" appears on the phones.
- [ ] Save a win, a draw and a 0–0. Each shows "Result saved". **(must)**
- [ ] Try saving with one score empty: it is refused.
- [ ] Two organizers open the same match. One saves, then the other saves a different score: the
      second is told it changed, or sees the first score. No score vanishes silently. **(must)**

## 4. Standings

- [ ] After each group round, work out one group by hand: points, goal difference and order all
      match. **(must)**
- [ ] Two teams level on points: the order follows head-to-head, then goal difference, then goals
      scored.
- [ ] **Download standings (CSV)** opens correctly in a spreadsheet.

## 5. Knockout progression

- [ ] After the last group match, the semi-finals fill in: A1 v B2 and B1 v A2. **(must)**
- [ ] A knockout draw in regular time is refused.
- [ ] Decide one semi-final on **Penalties** with a winner. The right team advances. **(must)**
- [ ] The losers appear in the third-place match.
- [ ] After the final, the champion is shown and the tournament is marked completed. **(must)**

## 6. Walkovers

- [ ] Use **Forfeit…** on a group match and choose the absent team. The **other** team wins, 3–0
      for football. **(must)**
- [ ] Standings count it. The match shows "W/O".
- [ ] A team that leaves for good: **Teams**, its name, then **Withdraw…**. Choose whether its
      results stay; its opponents win the rest either way. **Let … back in** undoes it.

## 7. Mobile usability

On a real Android phone and a real iPhone:

- [ ] Public page: text is readable without zooming, and the page itself does not slide sideways
      (the bracket may scroll).
- [ ] Enter a full result on the admin page with one hand.
- [ ] Lock the phone for 2 minutes, unlock it: the page catches up by itself. **(must)**
- [ ] Check it in bright light and in dark mode.

## 8. Public pages

- [ ] Someone with no account opens the public link on mobile data. **(must)**
- [ ] A saved result reaches every phone within about 30 seconds. **(must)**
- [ ] A player picks their team under **Fixtures → Show** and sees only their matches.
- [ ] The public page has no edit buttons, and `/admin` without the link says "Admin link needed".
      **(must)**
- [ ] Share only the **public** link in the group chat; the preview shows the name.

## 9. Recovery from mistakes

Practise these on purpose.

- [ ] **Wrong group score:** open **Finished**, change it and press
      **Update**. Standings correct themselves. **(must)**
- [ ] **Wrong knockout winner after the next match was played:** change it. The app lists the
      results it will clear and asks first. Cancel: nothing changed. Repeat and confirm, then
      re-enter the cleared match. **(must)**
- [ ] **Score on the wrong match:** under **Finished**, use **Clear…**. It returns to **To play** and
      the standings drop the points. **(must)**
- [ ] **Closed the admin page:** open the saved admin link on another device. **(must)**
- [ ] **Internet drops while saving:** an error appears. Reconnect, check the score, save again.

| Mistake                          | What to do                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| Saved a score on the wrong match | **Finished** → **Clear…** on that match, then enter the score on the right one                  |
| Forfeited the wrong team         | Enter the real score and press **Update**, or use **Forfeit…** again for the other team         |
| Wrong team name after the start  | **Teams** on the admin page, then its name                                                      |
| Missing team after the start     | Create a new tournament. Practical only before many results exist                               |
| Started with the wrong format    | Create a new tournament and share the new link                                                  |
| Auto-scheduled with wrong times  | Run **Schedule** again; finished and live matches keep their slots                              |
| Lost or leaked the admin link    | "Lost or leaked admin link" in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                         |
| Data badly damaged               | "Recovery" in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#recovery). It rewinds **all** tournaments |
| Site down                        | Carry on with your paper copy and enter the results later                                       |

## 10. Afterwards

- [ ] Download the standings and fixtures CSV files, and the **Backup**. Restore it as a new tournament, compare, remove the copy. **(must)**
- [ ] **Ask everyone to close the page.** Open tabs use up the free allowance.
- [ ] Next day, check the usage pages in Vercel and Neon.
- [ ] Decide: ready for a real event, or fix the list first?
