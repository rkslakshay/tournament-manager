import Link from "next/link";
import { Fragment, type CSSProperties } from "react";
import { CourtLines } from "@/components/court-lines";
import { FormatMark } from "@/components/format/format-mark";
import { PrimaryLogo } from "@/components/logo";
import { MyTournaments } from "@/components/my-tournaments";
import { MatchDayDemo } from "@/components/match-day-demo";
import { ShapeExplorer } from "@/components/shape-explorer";
import { Stadium } from "@/components/stadium";
import { buttonClass } from "@/components/ui/button";
import { competitionById, COMPETITIONS } from "@/lib/competitions";
import { DEMO_TOURNAMENTS } from "@/lib/demo";
import { SPORTS, type SportProfile } from "@/lib/sports";
import { tieText } from "@/lib/stage-flow";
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

function pointsText({ points, allowDraws }: SportProfile): string {
  const draw = allowDraws ? `, draw ${points.draw}` : "";
  const narrow = points.narrowWin ? `, narrow ${points.narrowWin} and ${points.narrowLoss}` : "";
  return `win ${points.win}${draw}, loss ${points.loss}${narrow}`;
}

const HEADLINE = "From first whistle to the podium.".split(" ");

const h2 = "font-display text-3xl font-extrabold sm:text-4xl";

export default function HomePage() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Stadium />
        {/* Keeps the words clear of the crowd. */}
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-b from-canvas from-35% via-canvas/90 via-60% to-transparent lg:bg-linear-to-r lg:from-canvas/95 lg:via-canvas/70 lg:via-45% lg:to-70%"
        />
        <div className="relative mx-auto grid max-w-6xl items-end gap-x-8 px-4 pt-12 sm:pt-16 lg:min-h-[41rem] lg:grid-cols-[1.15fr_1fr] lg:pt-20">
          <div className="lg:self-center lg:pb-24">
            <h1 className="text-[2.6rem] leading-[1.02] font-black sm:text-6xl xl:text-7xl">
              {HEADLINE.map((word, i) => (
                <Fragment key={word}>
                  {i > 0 && " "}
                  <span className="word" style={{ "--i": i * 1.4 } as CSSProperties}>
                    <span>{word}</span>
                  </span>
                </Fragment>
              ))}
            </h1>
            <p
              className="mt-6 max-w-lg animate-rise text-lg font-medium text-soft"
              style={{ "--i": 7 } as CSSProperties}
            >
              Podium draws the fixtures, keeps the tables and brackets right, and gives everyone one
              page to follow live. Any sport, any format, up to {MAX_TEAMS} teams.
            </p>
            <div
              className="mt-8 flex animate-rise flex-wrap gap-3"
              style={{ "--i": 9 } as CSSProperties}
            >
              <Link href="/new" className={buttonClass("gold", "lg")}>
                Create a tournament
              </Link>
              <Link
                href={`/t/${DEMO_TOURNAMENTS[0].slug}`}
                className={buttonClass("secondary", "lg")}
              >
                See a live page
              </Link>
            </div>
            <p
              className="mt-4 animate-rise text-sm font-medium text-soft"
              style={{ "--i": 11 } as CSSProperties}
            >
              Free, and nobody needs an account.
            </p>
          </div>
          <div
            className="relative animate-trophy justify-self-center pt-10 pb-6 lg:pb-10"
            style={{ "--i": 6 } as CSSProperties}
          >
            {/* The shadow it throws on the grass. */}
            <div
              aria-hidden
              className="absolute inset-x-4 bottom-3 h-8 rounded-[50%] bg-black/35 blur-lg lg:bottom-6"
            />
            <PrimaryLogo className="relative h-60 w-auto sm:h-80 lg:h-[25rem]" />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-24 px-4 py-16 sm:space-y-32 sm:py-24">
        <MyTournaments />

        <section
          aria-labelledby="how"
          className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-2"
        >
          <div className="reveal">
            <h2 id="how" className={h2}>
              From a list of names to a champion
            </h2>
            <ol className="mt-10">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="reveal relative grid grid-cols-[3.5rem_1fr] pb-9 last:pb-0"
                >
                  {i < STEPS.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute top-10 bottom-0 left-5 w-0.5 bg-line-strong"
                    />
                  )}
                  <span className="font-score flex size-10 items-center justify-center rounded-full bg-gold text-lg font-extrabold text-navy">
                    {i + 1}
                  </span>
                  <div className="pt-1.5">
                    <h3 className="text-lg font-bold">{step.title}</h3>
                    <p className="mt-1.5 text-soft">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="reveal">
            <MatchDayDemo />
          </div>
        </section>
      </div>

      <section aria-labelledby="shapes" className="night floodlit relative overflow-hidden text-fg">
        <CourtLines className="text-line" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <div className="reveal">
            <h2 id="shapes" className={h2}>
              Any shape you can think of
            </h2>
            <p className="mt-4 mb-10 max-w-2xl text-soft">
              Every box is a stage, and the gold lines show who goes through. Pick a shape, move the
              slider, and Podium works out the rest.
            </p>
          </div>
          <ShapeExplorer />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-24 px-4 py-16 sm:space-y-32 sm:py-24">
        <section aria-labelledby="formats">
          <h2 id="formats" className={`reveal ${h2}`}>
            Six ways to find a winner
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FORMAT_USES.map(([format, use]) => (
              <li key={format} className="reveal">
                <Link
                  href={`/new?format=${format}`}
                  className="lift group flex h-full items-start gap-5 rounded-card p-5"
                >
                  <span className="rounded-control bg-sunken p-3 text-soft transition-colors group-hover:bg-gold group-hover:text-navy">
                    <FormatMark format={format} />
                  </span>
                  <span>
                    <span className="text-lg font-bold">{FORMAT_LABELS[format]}</span>
                    <span className="mt-1 block text-sm text-soft">{use}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="real"
          className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[2fr_3fr]"
        >
          <div className="reveal">
            <h2 id="real" className={h2}>
              Run it like the real thing
            </h2>
            <p className="mt-5 text-soft">
              Start with the format of a real league or cup: its stages, points and tie-breaks are
              filled in, with the source of every rule. Then make it yours.
            </p>
            <Link href="/competitions" className={buttonClass("primary", "lg", "mt-7")}>
              Browse {COMPETITIONS.length} competitions
            </Link>
          </div>
          <ul className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
            {REAL.map((c) => (
              <li key={c.id} className="reveal border-b border-line last:border-0">
                <Link
                  href={`/competitions/${c.id}`}
                  className="group relative block py-4 pr-5 pl-6 transition-colors hover:bg-sunken/60"
                >
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-1 origin-center scale-y-0 bg-gold transition-transform duration-300 group-hover:scale-y-100"
                  />
                  <span className="font-bold">{c.name}</span>
                  <span className="mt-0.5 block text-sm text-soft">{c.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sports" className="grid gap-x-16 gap-y-10 lg:grid-cols-[2fr_3fr]">
          <div className="reveal">
            <h2 id="sports" className={h2}>
              It knows how your sport keeps score
            </h2>
            <p className="mt-5 text-soft">
              Sets, legs, overtime, shoot-outs, walkovers. Choose one of these {SPORTS.length}{" "}
              sports and its common rules are filled in. Change any of them, or type a sport that is
              not listed.
            </p>
          </div>
          <div
            className="reveal overflow-x-auto rounded-card border border-line bg-surface shadow-card"
            tabIndex={0}
            role="group"
            aria-label="Rules by sport"
          >
            <table className="w-full text-sm">
              <thead className="bg-sunken/60 text-left text-xs text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="px-5 py-3 font-medium">
                    Sport
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Decided by
                  </th>
                  <th scope="col" className="py-3 pr-5 font-medium">
                    Table points
                  </th>
                </tr>
              </thead>
              <tbody>
                {SPORTS.map((sport) => (
                  <tr
                    key={sport.name}
                    className="border-b border-line transition-colors last:border-0 hover:bg-sunken/50"
                  >
                    <th scope="row" className="px-5 py-2.5 text-left font-bold">
                      {sport.name}
                    </th>
                    <td className="py-2.5 pr-4 text-soft">{tieText(sport.tie)}</td>
                    <td className="py-2.5 pr-5 text-soft tabular-nums">{pointsText(sport)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="demos">
          <div className="reveal">
            <h2 id="demos" className={h2}>
              Demo tournaments
            </h2>
            <p className="mt-4 max-w-2xl text-soft">
              This is what players and spectators get: one link, no app and no sign-in. Scores
              appear on their screens within moments of being entered.
            </p>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_TOURNAMENTS.map((demo) => (
              <li key={demo.slug} className="reveal">
                <Link
                  href={`/t/${demo.slug}`}
                  className="lift group flex h-full flex-col overflow-hidden rounded-card"
                >
                  <span className="night floodlit relative block h-28 overflow-hidden">
                    <CourtLines className="text-line-strong" />
                    <FormatMark
                      format={demo.format}
                      className="absolute bottom-4 left-5 h-14! w-17! text-gold transition-transform duration-500 group-hover:scale-110"
                    />
                  </span>
                  <span className="block p-5">
                    <span className="text-lg font-bold">{demo.label}</span>
                    <span className="mt-1 block text-sm text-soft">{demo.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="night floodlit relative overflow-hidden text-fg">
        <CourtLines className="text-line" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <div className="reveal">
            <h2 className="font-display text-4xl font-black sm:text-5xl">
              Who are you playing on Saturday?
            </h2>
            <p className="mt-5 max-w-xl text-lg text-soft">
              You get a private link to manage your tournament and a public one to share.
            </p>
            <Link href="/new" className={buttonClass("gold", "lg", "mt-9")}>
              Start your tournament
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
