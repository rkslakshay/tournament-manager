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

| Class                             | Used for                                                   |
| --------------------------------- | ---------------------------------------------------------- |
| `animate-rise`, `--i` to stagger  | Lists and the first screen of a page                       |
| `animate-forward`, `animate-back` | Steps of the wizard                                        |
| `animate-pop`                     | A message, a score, a finished step                        |
| `animate-draw`, `animate-grow`    | Bracket and stage lines; progress and the podium           |
| `animate-live`                    | The dot of a live match, the only movement that never ends |
| `.reveal`                         | Parts of the landing page, when scrolled to                |
| `useMoves`                        | Rows that slide to their new place in a table or team list |

With "reduce motion" all of it is off, including the change of theme. Nothing waits for an animation.

## Phones

Everything works from 320 px. Controls are at least 40 px high and text in fields 16 px, so iPhones do
not zoom in. Brackets show one round at a time; the admin page one section at a time.

## Adding something

1. Use `Button`, `Card`, `Field`, `Chips`, `Tabs`, `ConfirmDialog`, `Progress` and `Crest` first.
2. Need a new colour? Give it a job and a name in both themes.
3. `npm run test:e2e` runs axe-core on the main pages in light and dark, on a desktop and a phone.
