# Blockers

Log anything that needs a human decision or that failed after 3 serious attempts.

```
## Task X.Y: title
- What was attempted
- Error or ambiguity
- What was done instead (skipped, simplified, assumption made)
```

## Task 2.3: Forfeit after start (RESOLVED in 7.5: per-match forfeit with walkover score)

- DESIGN.md says removing a team after start is not allowed and suggests offering a forfeit (the opponent gets a walkover). There is no roadmap task for a dedicated forfeit feature.
- Done instead: removal after start is refused with a message pointing to forfeits. Organizers can record a walkover as a normal result (for example 3-0). A dedicated "forfeit team" action, which would auto-lose all of a team's remaining matches, needs a decision on scoring (fixed walkover score per sport?) and is left for a human.

## Task 6.2: PostgreSQL not exercised against a live server (RESOLVED in 7.4)

- Resolved on 2026-10-21: `npm run test:pg` starts a real PostgreSQL 17 (embedded-postgres), runs `prisma migrate deploy` with the production migration, and passes all 96 server integration tests against it. No incompatibilities were found.

## Phase 12: a source link of the Six Nations no longer opens

- On 2026-12-21 all 84 source links of the 53 competitions were opened: 79 answer, 4 refuse automated
  requests (403: three ICC pages and ProPakistani; they open in a browser), and one is gone:
  `https://www.sixnationsrugby.com/rules/` answers 404.
- The organizer's site builds its pages in the browser, and no rules page was found at the usual
  addresses. A replacement was not guessed.
- Done instead: the Six Nations stays "Partially verified", with its second source. A person should find
  the current rules page, read it, and replace the link in `research/official.json`.

## Task 15.4: Who answers for privacy

- The privacy page says what Podium shows and stores. It names no operator and no private address, because
  none was given, and it does not claim to meet any law.
- Done instead: the contact is the public issue list on GitHub, with a warning not to post personal details.
- Since 2026-12-27 the page shows `OPERATOR_NAME` and `OPERATOR_CONTACT` when they are set.
- Needed from the owner before the first club: that name and address. How long copies are kept is proposed in
  [docs/PILOT.md](docs/PILOT.md#data). Before a public launch: somebody who checks the page for the countries it is used in.
