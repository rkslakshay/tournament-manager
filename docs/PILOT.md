# The pilot: three to five clubs

Everything for a first trial with real organizers. **Nobody has been invited, and nothing is online yet.** What has to happen
before: [RELEASE.md](RELEASE.md).

## Who can take part

All of these:

- You know the organizer, and have their phone number.
- A volunteer event of 8 to 32 teams in one place. No entry fee that anybody earns from, no ticket sales, nobody pays you.
  The free host allows [non-commercial use only](COMMERCIAL.md#3-hosting-at-0).
- They accept that it is a trial, and keep a list of results on paper as well.
- One event at a time. You are reachable while it is on.

Not in this trial: events with prize money that matters, tournaments of children where real names would be shown, anything where a lost hour
of results does damage.

**It costs clubs nothing.** There is nothing to buy in Podium. Do not promise that it stays free or stays online: nobody has decided that.

## Before you invite

- [ ] The gate in [RELEASE.md](RELEASE.md#gate-2-invite-the-first-club) is passed.
- [ ] You decided on the points marked **you** there.
- [ ] You have ready: the address of the site, the invite code, your phone.

## Invitation, to copy

Replace what is in brackets. Send the invite code in a separate message, only to who said yes.

> Hi [name], I am building Podium, a free website that runs a tournament: teams, fixtures, results, tables and brackets, with a page that
> players and parents can follow on their phone. I am looking for [three to five] organizers to try it with a real event.
>
> It is a trial. It costs nothing, and it can have faults, so please keep the results on paper too. I will help you set it up (20 minutes)
> and be reachable on the day. Afterwards I would like to ask you some questions.
>
> The page of a tournament can be read by everybody who has its link, so we use team names, not full names of children.
>
> Would [event and date] suit? If yes, I will send you the address and a code.

## For the organizer, to copy

> **1. Create.** Open [address], choose **Create**, enter the invite code when it asks. Do not pass the code on.
> **2. Keep your admin link.** It is shown once and is the only key to your tournament. Press **Email it to myself** and save it in a second place too.
> **3. Teams.** Type them in, or open the sign-up on the **Teams** page and share the public link. You accept each team yourself.
> **4. Helpers.** Under **Helpers**, make each of them a link of their own: _scorekeeper_ for results, _co-organizer_ for more. Never share your own link.
> **5. Check every team, then start.** After the start no team can be added.
> **6. Share the public link** in your group. Results show within about 30 seconds.
> **7. Before the first match and after the last:** download the **Backup**.
> **What may be entered:** names of teams, places and times. No phone numbers, birthdays or full names of children. Everybody with the link can read it.
> **Something is wrong?** Go on on paper, and call me: [your number].
> **Afterwards** you can download everything, or remove the tournament yourself on the admin page.

## Each day

1. **Welcome,** 20 minutes with each organizer: let them do steps 1 to 4 themselves and only watch.
2. **Test event,** a week before the real one: 4 made-up teams, sign-up opened, one helper on a phone, results to the end, a
   backup downloaded and restored, then removed.
3. **Match day.** `npm run check:live` in the morning, a [backup of the database](DEPLOYMENT.md#backups) before the first match and one after the last. Change nothing on the site.
4. **Within two days, ask the organizer:** What did you do before? Where did you get stuck? What did helpers ask? Did you go back to
   paper, and when? Will you use it for the next one? What would have to be there first?
5. **Ask five spectators:** How did you get to the page? Did you find your team at once? Was the result there when you looked?

## Support

One address, `OPERATOR_CONTACT`, and your phone on match days. Answer within an hour on a match day, otherwise within a day. For each problem write down:
date, club, what they wanted, what happened, what helped, result lost or not. **Never an admin link or a name of a player.** The same question twice is a fault of
the product. A fault of the program goes to GitHub without names of clubs, because everybody can read it there.

## Data

| Question                    | Answer                                                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who makes backups?          | **Both.** You: the whole database, before and after each match day. The organizer: a file of their tournament. Nothing is automatic beyond the 6 hours of the host                                      |
| Who restores?               | The organizer, from their file, as a new tournament with a new address. You, for the whole database                                                                                                     |
| How long does it stay?      | Podium deletes nothing by itself. 30 days after the last match ask the organizer: keep it public or remove it. Without an answer in 30 more days, send them the backup and remove it                    |
| And your copies?            | Delete dumps of the database after 90 days                                                                                                                                                              |
| How does a club leave?      | Backup file and tables (CSV) at any time; **Remove tournament** deletes the rest at once. Copies hold it until they are deleted                                                                         |
| Somebody asks to be removed | The organizer renames the team the same day. If they do not answer, you remove the tournament ([how](DEPLOYMENT.md#watching-the-site)). Then delete it from copies too, or note it for when they expire |

## If something happens

| What                                    | First                                                       | Then                                                                                           |
| --------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The site is down                        | Organizers go on on paper; `check:live`, logs               | [If something goes wrong](DEPLOYMENT.md#if-something-goes-wrong); enter the results afterwards |
| A wrong result                          | The organizer corrects it; the history shows who entered it | Stop that helper's link if it was not a mistake                                                |
| An admin link reached a stranger        | **Replace admin link** at once                              | Look through the history; restore the last backup if needed                                    |
| An admin link is lost                   | Call the organizer on the number you had before             | [New admin link](DEPLOYMENT.md#lost-or-leaked-admin-link)                                      |
| The invite code went round              | Change `CREATE_CODE` in Vercel and redeploy                 | Look at what was created; remove what does not belong                                          |
| Many senseless sign-ups                 | The organizer closes the sign-up and declines them          | Type the teams in instead                                                                      |
| Something offensive or private is shown | Take it down within the hour                                | Tell the organizer; for personal data ask a professional what the law requires                 |
| Results are gone                        | Stop the site, change nothing                               | [Recovery](DEPLOYMENT.md#recovery)                                                             |

### Podium fails in the middle of an event

1. **Paper at once,** do not wait: match, score, time. So print the fixtures of the public page, or take pictures of them, **before** the start.
2. **Wait 10 minutes for the site, no longer.** Tell the organizer when you look again. Do not deploy anything new while matches are on.
3. **Site is back:** enter the results from paper in the order of play. The tables are worked out again by themselves.
4. **Site is back, but results are missing or wrong:** the organizer restores their last backup file as a new tournament, enters the rest from paper, and
   shares the **new** public link; helpers need new links too. Leave the damaged one as it is until you know why.
5. **Site stays away:** finish on paper. The event counts as "back to paper" below.

## Go on, pause, or stop

The numbers were chosen beforehand, by judgement. **Go on** after three real events when all are true:

- No saved result was lost, and nobody got in without a link.
- 4 of 5 organizers (or all of three) set up their tournament without your hands.
- Every problem was answered the same day.
- At least half say that they will use it again, and name the event.

**Pause,** and invite nobody new, while one of these is true: a problem is not understood; the last backup is older than a day in a week with an event; Vercel or Neon shows
more than 70% of a monthly limit; you cannot be reached on the day.

**Stop at once** if a saved result is lost, somebody gets in without a link, or two events in a row went back to paper.
