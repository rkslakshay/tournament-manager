# Design

## Users

- **Organizer**: runs the tournament, enters results. Needs speed and no mistakes.
- **Viewer**: players and fans on mobile, following along. Needs a clear, fast, read-only page.

## Pages

| Route                                 | Audience  | Purpose                                                                                     |
| ------------------------------------- | --------- | ------------------------------------------------------------------------------------------- |
| `/`                                   | all       | What Podium does, with a working format explorer; demos; tournaments managed on this device |
| `/new`                                | organizer | Create: basics, format and rules (including the designer), review                           |
| `/dashboard`                          | organizer | The tournaments managed on this device: progress, live matches, what waits                  |
| `/competitions`, `/competitions/[id]` | organizer | Formats of real competitions, with sources and differences, to start from                   |
| `/t/[slug]`                           | viewer    | Public page: Standings, Fixtures, Bracket, Format                                           |
| `/t/[slug]/admin`                     | organizer | Teams, format, start, results, corrections, withdrawals, schedule, admin link               |

## Public page (mobile first)

- Header: tournament name, sport, status badge (Live / Upcoming / Completed).
- Tabs: **Standings** (table), **Fixtures** (grouped by stage and round), **Bracket** (one per knockout stage; one round at a time on a phone), **Format** (the stages as a diagram and in sentences, with the rules). Tabs without content are left out.
- A "Live" dot on matches in progress. Page updates without reload.
- Share button copies the URL; open-graph metadata so links preview nicely in WhatsApp and social apps.

## Organizer flow

1. Name the tournament and its sport, choose a format, and receive the admin link (copy prompt: "Save this link, it is the only way to manage your tournament").
2. Add teams (paste a list, one per line). Drag to reorder seeds.
3. Check the format against the real number of teams. A custom format that no longer fits says why, and can be fitted again with one button. The format can change until the start.
4. Preview generated fixtures, then **Start** (locks teams and format).
5. Enter results inline: one score, or one per set or leg. The winner advances immediately.
6. Optional: assign venues and time slots using the auto-scheduler. Single matches cannot be moved by hand; running it again plans the open ones anew.
7. Finished, or made by mistake: **Remove tournament…** under "Admin access on this device". The name has to
   be typed. Everyone who has it open is told; there is no way back but a backup.

## API contract (REST, JSON)

```
POST   /api/tournaments                      create -> { slug, adminToken }
GET    /api/t/:slug                          public view (ETag; 304 when unchanged)
DELETE /api/t/:slug                          (admin) { name } remove the tournament for good
GET    /api/t/:slug/events                   SSE stream
POST   /api/t/:slug/teams                    (admin) add team(s)
DELETE /api/t/:slug/teams/:teamId            (admin)
PUT    /api/t/:slug/teams/order              (admin) reseed
POST   /api/t/:slug/start                    (admin) generate fixtures
PUT    /api/t/:slug/matches/:id/result       (admin) record or edit result
PUT    /api/t/:slug/matches/:id/status       (admin) mark LIVE or back to SCHEDULED
POST   /api/t/:slug/matches/:id/clear        (admin) remove a result entered by mistake
PATCH  /api/t/:slug/teams/:id                (admin) { name } correct a name, at any time
PUT    /api/t/:slug/teams/:id/withdrawn      (admin) { withdrawn, voidResults?, reopen?, confirmReset? }
PUT    /api/t/:slug/teams/:id/adjustments    (admin) { adjustments, confirmReset? } points added or taken away
GET    /api/t/:slug/history                  (admin) the latest 200 changes
POST   /api/tournaments/restore              { backup, name?, fresh? } a new tournament from a backup file
GET    /api/health                           200 when the site reaches its database
GET    /api/t/:slug/backup                   (admin) everything for a file, history included: no codes or sign-ups
GET    /api/t/:slug/helpers                  (owner) who has a link of their own
POST   /api/t/:slug/helpers                  (owner) { name, role } -> { helper, token }, once
DELETE /api/t/:slug/helpers/:helperId        (owner) stop one link
POST   /api/t/:slug/sign-ups                 (public) { name } a team asks to take part
GET    /api/t/:slug/sign-ups                 (admin) teams that wait for an answer
PUT    /api/t/:slug/sign-ups                 (admin) { open }
PATCH  /api/t/:slug/sign-ups                 (admin) { ids, accept }
PUT    /api/t/:slug/format                   (admin) { config } change the format before the start
GET    /api/t/:slug/admin-link               (admin) is this code valid?
POST   /api/t/:slug/admin-link               (admin) prepare a new code
PUT    /api/t/:slug/admin-link               (new code) activate it, stopping all others
PUT    /api/t/:slug/matches/:id/forfeit      (admin) { teamId } forfeits; opponent wins by walkover
POST   /api/t/:slug/schedule                 (admin) run auto-scheduler
```

Admin auth: `Authorization: Bearer <token>` header. The token is the owner's or a helper's. Scorekeepers may
only check their link, enter results and mark matches live; co-organizers may do all that says (admin) except
removing the tournament and replacing the admin link; the rest is for the owner. Where `CREATE_CODE` is set, making or restoring
a tournament also needs `X-Podium-Invite`. Errors: `{ error: { code, message, details? } }` with proper HTTP status.

## Edge cases the design must handle

- Odd number of teams (round-robin byes, bracket byes).
- Minimum 2 teams; sensible maximum (e.g. 128).
- Draws in knockout matches: require a winner (extra-time/penalty field) or disallow draws.
  Implemented: results carry `decidedBy` (REGULAR | EXTRA_TIME | AWAY_GOALS | PENALTIES | REVISED_TARGET | NO_RESULT | WALKOVER). In knockouts
  the higher score wins (regular or extra time); a level score is accepted only with PENALTIES
  and the shoot-out winner. In a league, draws stay draws unless the rules say there are none; then somebody must win, and narrow wins can score differently. Match
  cards show AET, Pens or W/O. The rules live in `src/lib/result-rules.ts`, shared by the
  server and the admin form.
- Editing a result that already advanced a team (invalidate downstream with confirmation).
- Removing a team after start: not allowed. A team that leaves is **withdrawn**: its results stay and
  its opponents win every match it still has, also in later rounds. It can be let back in, and
  can then play what it missed. Where the rules say so, its results are left out of league tables instead.
- A single missed match is a **forfeit**: the organizer picks which team forfeits and the opponent wins with the
  tournament's walkover score (default 3-0; 1-0 for game-scored sports such as chess or tennis).
  It is stored as a normal result marked `WALKOVER`, so it counts in standings, advances the
  winner in brackets and follows the edit policy like any other result.
- Removing a tournament while others save or read: the removal takes its turn like any change; what comes after it gets 404.
- Duplicate team names (reject, case-insensitive).
- Two organizers editing at once: every match has a version, so the second of two results for the same match is refused with a clear message.
- Viewer opens page mid-tournament: always fetch full current state, never rely on missed events.

## The designer

For somebody who has never heard "seed" or "bracket":

- It starts from fifteen ready-made shapes fitted to the number of teams, not from an empty page.
- The diagram comes first. Every box is a stage; gold lines are teams going through. Pressing a box
  opens its settings. A box with a problem is marked **Fix**.
- Under it, each stage is told in a sentence made from the engine's own answer, not from the form.
- Problems say what to change ("Place 6 of Pools is chosen, but it has 4 teams in its smallest
  group"). Only causes are listed, not what follows from them.
- Details that do not apply are hidden, such as the draw for a single table.

## On a phone

Not a smaller desktop page; the work is arranged differently.

- **Entering results:** one team per line with its score beside it, the overs under it, and Save as wide as a
  thumb. Later rounds are folded away. One team's matches can be picked from a list.
- **Managing:** one section at a time (Results, Schedule, Teams, History, Format, Access) from a bar that stays in
  reach, instead of one very long page.
- **Brackets:** one round at a time, opened at the round being played. Under each match stands where its
  winner goes.
- **Following a team:** pressing a name in a table shows its next match, place, form and results. The choice
  is remembered on the device, and a link opens the same view for others.
- **Designing:** a list of stages, each opening in place, with the same sentences as on a desktop.

## Visual design

The rules, colours and components are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

- **Identity:** Podium. Navy and gold from the logo. Light mode is a match by day, dark mode the same
  ground under floodlights. Gold marks who goes through and the one main action of a page; crimson is
  live, red destroys something. Archivo, wide for headings.
- **Motion:** answers what somebody did, or shows what changed: a table row slides to its new place, the
  winner's line is drawn to the next round. None of it with "reduce motion".
- **Tables:** gold marks at the edge, and a line of text saying what they mean, so colour is never alone.
- **Accessibility:** works by keyboard, labelled inputs, WCAG AA contrast, controls of at least 40 px on a
  phone, Cancel focused in destructive dialogs. Light and dark follow the system until one is
  chosen.

## Demo data

`npm run db:seed` creates six public demo tournaments: an 8-team league, a 12-team cup with byes, 16 teams
in groups and a knockout, a 10-player Swiss, a cricket league with second-chance play-offs, and a badminton
Swiss followed by a best-of-three knockout.
