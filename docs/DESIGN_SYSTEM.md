# Design system

One idea carries the look: **a match by day and a match by night**. Light mode is the ground in
daylight, dark mode the same ground under floodlights. Navy and gold come from the Podium logo, which
is used as it was delivered and never redrawn.

Everything below lives in [globals.css](../src/app/globals.css). Components never name a colour value.

## What the audit found (2026-12-22)

| Area         | Before                                                                                    | Now                                                             |
| ------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Pages        | Organizers had a list of links on the home page                                           | A dashboard with progress, live matches and what waits for them |
| Theme        | Followed the system only; 229 pairs of light and dark classes written by hand             | A choice that stays; one set of names                           |
| Identity     | Blue as the main colour, while the logo is navy and gold                                  | Navy and gold                                                   |
| Motion       | Almost none; nothing showed what a result had changed                                     | Rows move, lines are drawn, steps slide                         |
| Navigation   | On phones the link to the real competitions was missing                                   | A menu                                                          |
| Creating     | Half of the first step was empty; closing the page lost everything                        | A preview while typing, and a draft                             |
| Public pages | Teams were plain text; a champion was one line; a large bracket could not be made smaller | Crests, a podium, zoom                                          |
| Admin        | Many equal black buttons; messages pushed the page down                                   | One gold action, compact rows, messages over the page           |
| Consistency  | Cards, corners and spacing differed from page to page                                     | Three corner sizes, two shadows                                 |

## Colours

| Name                           | Job                                                           | Light                | Dark                    |
| ------------------------------ | ------------------------------------------------------------- | -------------------- | ----------------------- |
| `canvas`, `surface`, `sunken`  | Page, card, and what lies deeper than a card                  | #f5f7fa #fff #e9edf3 | #0b1220 #121d32 #1c2b46 |
| `line`, `line-strong`, `field` | Dividers, card edges, borders of inputs                       |                      |                         |
| `fg`, `soft`, `muted`          | Text: main, second, small print                               | #101d35              | #f3f5f9                 |
| `gold`, `gold-bright`          | Who goes through, progress, the main action                   | #d4af62 #e8c875      | the same                |
| `gold-ink`, `gold-soft`        | Gold as text, and as a background                             | #765611              | #e8c875                 |
| `accent`                       | Links                                                         | #1d4079              | #e8c875                 |
| `solid`                        | Ordinary buttons                                              | navy                 | near white              |
| `live`, `warn-*`, `danger-*`   | A match being played, a caution, something destroyed or wrong |                      |                         |

- Tailwind's own colours are switched off. `text-slate-500` does nothing.
- `.night` gives any part of a light page the dark look: tournament headers and bands.
- Gold is never the text colour on a light page; `gold-ink` is.
- Light on navy (`.floodlit`) is cool white, never gold: gold over navy turns to olive. In the dark theme the band
  is bluer than the page.
- Colour never says something alone. A gold edge has a line of text under the table, a live match the
  word "Live".

## Type, shape and depth

- Archivo, one variable font served from the site. Headings are wide (`font-display`), scores narrow
  with figures of equal width (`font-score`).
- Corners: `rounded-control` for buttons and fields, `rounded-card`, `rounded-panel` for large ones.
- Shadows: `shadow-card` at rest, `shadow-lift` when raised or floating.

## Buttons

`gold` for the one main action of a view, `primary` for ordinary saving, `secondary`, `ghost`, and
`danger` only inside a dialog that says what will be lost.

## Movement

Movement shows what changed or where something came from. It never makes anybody wait: every control
works from its first frame, and nothing loops except the dot of a live match and what is still loading.

Durations are in `globals.css` (`--t-*`) and, for code, in `src/lib/motion.ts` (`T`, `EASE`, `play`):

| Name       | Time   | For                                             |
| ---------- | ------ | ----------------------------------------------- |
| `quick`    | 160 ms | Hover and press                                 |
| `base`     | 280 ms | What opens and closes: menus, folds, cards      |
| `move`     | 460 ms | What travels: steps, tabs, messages             |
| `show`     | 760 ms | The few moments worth watching                  |
| `--t-step` | 65 ms  | Between one item of a list and the next (`--i`) |

Things arrive on `--ease-out`, travel on `--ease-in-out`, and only small or festive things use
`--ease-spring`.

| Use                                            | For                                                               |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `.stagger` on a list, or `animate-rise`        | Lists and the first screen of a page                              |
| `.reveal`                                      | What is scrolled to. Until then it is simply there, also in print |
| `animate-forward`, `animate-back`              | Steps, tabs and rounds, from the side they are on                 |
| `useSlide` with `.underlined` or `.pill`       | The mark of a chosen tab, page or filter glides to the next one   |
| `useMoves`                                     | Rows slide to a new place; `ranked` adds gold and arrows          |
| `<Roll>`, `<CountUp>`, `<Arrive>`              | A score that changes, a total, a team that reaches a match        |
| `animate-draw`, `animate-comet`                | Bracket and stage lines, and the light that runs along them       |
| `animate-fill`, `animate-grow`                 | Progress bars, the steps of the podium                            |
| `animate-pop`, `animate-toast`, `animate-turn` | Small confirmations, messages, icons that change                  |
| `animate-nudge`                                | A field or message that says no                                   |
| `<Button busy>`                                | Something is being saved                                          |

Rules:

- Animate `transform` and `opacity`. Anything else is laid out or painted again on every frame.
- The stadium moves on wide screens only. On a slow phone it cost half the frames.
- With "reduce motion" all of it is off, in CSS by one rule and in code by `play`. The arrows that say
  which way a team moved stay, because they are information.
- Film a new animation and look at its frames. Rows that jumped and a dialog that emptied while it
  closed were found that way, not by tests.

## Phones

Everything works from 320 px. Controls are at least 40 px high and text in fields 16 px, so iPhones do
not zoom in. Brackets show one round at a time; the admin page one section at a time.

Messages lie on the bar of sections, never over a match. A team name wraps; it is cut only where the
whole name stands elsewhere on the page.

## Adding something

1. Use `Button`, `Card`, `Field`, `Chips`, `Tabs`, `ConfirmDialog`, `Progress` and `Crest` first.
2. Need a new colour? Give it a job and a name in both themes.
3. `npm run test:e2e` runs axe-core on the main pages in light and dark, on a desktop and a phone.
