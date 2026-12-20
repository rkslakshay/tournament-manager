import Link from "next/link";
import { CourtLines } from "@/components/court-lines";
import { FormatMark } from "@/components/format/format-mark";
import { PrimaryLogo } from "@/components/logo";
import { MyTournaments } from "@/components/my-tournaments";
import { StandingsTable } from "@/components/public/standings-table";
import { ShapeExplorer } from "@/components/shape-explorer";
import { buttonClass } from "@/components/ui/button";
import { competitionById, COMPETITIONS } from "@/lib/competitions";
import { DEMO_TOURNAMENTS } from "@/lib/demo";
import type { PublicStandingRow } from "@/lib/public-view";
import { SPORTS, type SportProfile } from "@/lib/sports";
import { tieText, type FlowRow } from "@/lib/stage-flow";
import { FORMAT_LABELS, MAX_TEAMS, type Format } from "@/lib/tournament-config";

const FORMAT_USES: ReadonlyArray<[Format, string]> = [
  ["ROUND_ROBIN", "Leagues and small events where everyone should meet everyone."],
  ["SINGLE_ELIM", "A cup in a day. Strong teams are kept apart and get the byes."],
  ["DOUBLE_ELIM", "Esports and racket sports, where one bad match should not end it."],
  ["GROUP_KNOCKOUT", "Every team gets several matches, and there is still a final."],
  ["SWISS", "Chess and large fields: a fair ranking in a few rounds."],
  ["CUSTOM", "Anything else, from stages you put together yourself."],
];

const REAL = ["premier-league", "icc-t20-world-cup", "wimbledon", "mls"].flatMap(
  (id) => competitionById(id) ?? [],
);

const STEPS = [
  {
    title: "Choose a shape",
    text: "Pick the sport and Podium fills in its usual rules. Take an ordinary format, start from a proven one, or build your own from stages.",
  },
  {
    title: "Paste your teams",
    text: "One name per line. Order them by strength, sort by rating, or shuffle. You see every pairing before anything is final.",
  },
  {
    title: "Enter scores as they happen",
    text: "Tables, brackets and the next round follow by themselves. Entered something wrong? Correct it, and Podium shows what it changes first.",
  },
];

/** Illustration only: a four-team league after each team has played twice. */
const EXAMPLE_ROWS: PublicStandingRow[] = (
  [
    ["Red Lions", 2, 0, 0, 5, 1],
    ["Blue Sharks", 1, 0, 1, 3, 3],
    ["Green Eagles", 0, 1, 1, 2, 3],
    ["Golden Bears", 0, 1, 1, 1, 4],
  ] as const
).map(([teamId, won, drawn, lost, goalsFor, goalsAgainst], i) => ({
  teamId,
  rank: i + 1,
  played: won + drawn + lost,
  won,
  drawn,
  lost,
  goalsFor,
  goalsAgainst,
  goalDifference: goalsFor - goalsAgainst,
  points: won * 3 + drawn,
  bonus: 0,
  adjustment: 0,
}));
const EXAMPLE_PLACES: FlowRow[] = [
  { first: 1, last: 2, places: "1 to 2", text: "Semi-finals", to: "s2", tone: "THROUGH" },
];

function pointsText({ points, allowDraws }: SportProfile): string {
  const draw = allowDraws ? `, draw ${points.draw}` : "";
  const narrow = points.narrowWin ? `, narrow ${points.narrowWin} and ${points.narrowLoss}` : "";
  return `win ${points.win}${draw}, loss ${points.loss}${narrow}`;
}

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <CourtLines className="text-slate-800" />
        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-12 sm:pt-20">
          <PrimaryLogo className="mb-8 h-36 w-auto sm:h-44 lg:absolute lg:top-14 lg:right-4 lg:mb-0 lg:h-64 xl:h-80" />
          <h1 className="max-w-3xl text-4xl lg:max-w-2xl xl:max-w-3xl leading-[1.08] font-extrabold tracking-tight sm:text-6xl">
            Run a tournament of any shape.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-200">
            Podium draws the fixtures, keeps the tables and brackets right, and gives everyone one
            page to follow live. For clubs, schools, offices and anyone with a whistle.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" className={buttonClass("inverse", "lg")}>
              Create a tournament
            </Link>
            <Link
              href={`/t/${DEMO_TOURNAMENTS[0].slug}`}
              className={buttonClass(
                "ghost",
                "lg",
                "border border-slate-500 text-white hover:bg-slate-800 dark:text-white",
              )}
            >
              See a live page
            </Link>
          </div>
          <p className="mt-4 text-sm text-slate-300">Free, and nobody needs an account.</p>

          <div className="mt-14">
            <h2 className="mb-4 text-xl font-semibold">Try one: every box is a stage</h2>
            <ShapeExplorer />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-16 sm:space-y-28 sm:py-24">
        <MyTournaments />

        <section aria-labelledby="how" className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <h2 id="how" className="font-display text-3xl font-bold tracking-tight">
              From a list of names to a champion
            </h2>
            <ol className="mt-8 space-y-7">
              {STEPS.map((step, i) => (
                <li key={step.title} className="grid grid-cols-[2.5rem_1fr]">
                  <span className="font-display text-2xl leading-7 font-bold text-accent-600 dark:text-accent-500">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">{step.title}</h3>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <figure>
            <StandingsTable
              title="Saturday League"
              rows={EXAMPLE_ROWS}
              teamName={(name) => name}
              places={EXAMPLE_PLACES}
            />
            <figcaption className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              An example table. Gold marks who goes through, here and everywhere else.
            </figcaption>
          </figure>
        </section>

        <section
          aria-labelledby="real"
          className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[2fr_3fr]"
        >
          <div>
            <h2 id="real" className="font-display text-3xl font-bold tracking-tight">
              Run it like the real thing
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-300">
              Start with the format of a real league or cup: its stages, points and tie-breaks are
              filled in, with the source of every rule. Then make it yours.
            </p>
            <Link href="/competitions" className={buttonClass("primary", "lg", "mt-6")}>
              Browse {COMPETITIONS.length} competitions
            </Link>
          </div>
          <ul className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {REAL.map((c) => (
              <li key={c.id}>
                <Link href={`/competitions/${c.id}`} className="group block py-3.5">
                  <span className="font-semibold group-hover:underline">{c.name}</span>
                  <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-300">
                    {c.summary}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="formats">
          <h2 id="formats" className="font-display text-3xl font-bold tracking-tight">
            Six ways to find a winner
          </h2>
          <ul className="mt-8 grid border-t border-slate-300 sm:grid-cols-2 sm:gap-x-12 dark:border-slate-700">
            {FORMAT_USES.map(([format, use]) => (
              <li key={format} className="border-b border-slate-200 dark:border-slate-800">
                <Link
                  href={`/new?format=${format}`}
                  className="group grid grid-cols-[4.5rem_1fr] items-center py-5"
                >
                  <FormatMark
                    format={format}
                    className="text-slate-500 transition-colors group-hover:text-accent-600 dark:text-slate-400 dark:group-hover:text-accent-500"
                  />
                  <span>
                    <span className="font-semibold group-hover:underline">
                      {FORMAT_LABELS[format]}
                    </span>
                    <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-300">
                      {use}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sports" className="grid gap-x-12 gap-y-8 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 id="sports" className="font-display text-3xl font-bold tracking-tight">
              It knows how your sport keeps score
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-300">
              Sets, legs, overtime, shoot-outs, walkovers. Choose one of these {SPORTS.length}{" "}
              sports and its common rules are filled in. Change any of them, or type a sport that is
              not listed.
            </p>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Rules by sport">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500 dark:text-slate-400">
                <tr className="border-b border-slate-300 dark:border-slate-700">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Sport
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Decided by
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Table points
                  </th>
                </tr>
              </thead>
              <tbody>
                {SPORTS.map((sport) => (
                  <tr key={sport.name} className="border-b border-slate-200 dark:border-slate-800">
                    <th scope="row" className="py-2 pr-4 text-left font-semibold">
                      {sport.name}
                    </th>
                    <td className="py-2 pr-4">{tieText(sport.tie)}</td>
                    <td className="py-2 tabular-nums">{pointsText(sport)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="demos">
          <h2 id="demos" className="font-display text-3xl font-bold tracking-tight">
            Demo tournaments
          </h2>
          <p className="mt-4 max-w-2xl text-slate-600 dark:text-slate-300">
            This is what players and spectators get: one link, no app and no sign-in. Scores appear
            on their screens within moments of being entered.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_TOURNAMENTS.map((demo) => (
              <li key={demo.slug}>
                <Link
                  href={`/t/${demo.slug}`}
                  className="block h-full rounded-lg border border-slate-300 bg-white p-5 transition-colors hover:border-accent-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-accent-500"
                >
                  <span className="font-semibold">{demo.label}</span>
                  <span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">
                    {demo.description}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="relative overflow-hidden bg-slate-950 text-white">
        <CourtLines className="text-slate-800" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-20">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Who are you playing on Saturday?
          </h2>
          <p className="mt-4 max-w-xl text-slate-200">
            Up to {MAX_TEAMS} teams. You get a private link to manage it and a public one to share.
          </p>
          <Link href="/new" className={buttonClass("inverse", "lg", "mt-8")}>
            Start your tournament
          </Link>
        </div>
      </section>
    </>
  );
}
