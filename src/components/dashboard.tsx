"use client";

import Link from "next/link";
import {
  Fragment,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { FormatMark } from "@/components/format/format-mark";
import { Icon, type IconName } from "@/components/icon";
import { CountUp } from "@/components/motion";
import { KickOffTime } from "@/components/kick-off-time";
import { CompactLogo } from "@/components/logo";
import { Progress } from "@/components/progress";
import { MatchCard } from "@/components/public/match-card";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { usePhone } from "@/components/use-phone";
import { useManagedViews } from "@/components/use-managed-views";
import { overviewOf, type Overview } from "@/lib/dashboard";
import type { PublicMatch } from "@/lib/public-view";
import { indexMatches, teamNamer } from "@/lib/view-model";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "upcoming", label: "Upcoming" },
  { id: "finished", label: "Finished" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];
const LATEST = 3;

const adminHref = (o: Overview) => `/t/${o.view.tournament.slug}/admin`;

/** Everything an organizer runs from this device: what waits for them first, then the rest. */
export function Dashboard() {
  const managed = useManagedViews();
  const all = useMemo(() => {
    const now = new Date().toISOString();
    return managed?.views.map((view) => overviewOf(view, now)) ?? null;
  }, [managed]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-20 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Dashboard</h1>
          <p className="mt-2 text-soft">
            The tournaments you manage on this device. Keep your admin links safe as well.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 max-sm:w-full">
          <Link href="/new?start=template" className={buttonClass("secondary")}>
            Use a template
          </Link>
          <Link href="/new" className={buttonClass("gold")}>
            <Icon name="plus" className="size-4" />
            New tournament
          </Link>
        </div>
      </div>
      {managed && managed.failed > 0 && managed.views.length > 0 && (
        <p
          role="alert"
          className="mt-6 rounded-card border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink"
        >
          {managed.failed === 1 ? "One tournament" : `${managed.failed} tournaments`} could not be
          loaded. Check your connection and reload the page.
        </p>
      )}
      {all === null ? (
        <Skeletons />
      ) : all.length > 0 ? (
        <Overviews all={all} />
      ) : managed?.failed ? (
        <Failed />
      ) : (
        <Empty />
      )}
    </div>
  );
}

function Overviews({ all }: { all: Overview[] }) {
  const phone = usePhone();
  const [filter, setFilter] = useState<Filter>("all");
  const count = (f: Filter) => all.filter((o) => f === "all" || o.phase === f).length;
  const shown = all.filter((o) => filter === "all" || o.phase === filter);
  const live = all.flatMap((o) => o.live.map((match) => ({ o, match })));
  const tasks = all.filter((o) => o.task !== null);
  const latest = all.flatMap((o) => (o.latest ? [{ o, match: o.latest }] : [])).slice(0, LATEST);
  const sum = (of: (o: Overview) => number) => all.reduce((n, o) => n + of(o), 0);

  return (
    <>
      <dl className="mt-8 grid grid-cols-2 overflow-hidden rounded-card border border-line bg-surface shadow-card lg:grid-cols-4">
        {(
          [
            ["Running", <CountUp key="r" value={count("running")} />, "whistle"],
            ["Upcoming", <CountUp key="u" value={count("upcoming")} />, "clock"],
            ["Teams", <CountUp key="t" value={sum((o) => o.view.teams.length)} />, "list"],
            [
              "Matches played",
              <Fragment key="m">
                <CountUp value={sum((o) => o.done)} /> of {sum((o) => o.total)}
              </Fragment>,
              "trophy",
            ],
          ] as Array<[string, ReactNode, IconName]>
        ).map(([term, value, icon], i) => (
          <div
            key={term}
            className="relative flex animate-rise flex-col-reverse justify-end border-line p-4 max-lg:odd:border-r max-lg:nth-[-n+2]:border-b sm:py-5 sm:pr-5 sm:pl-20 lg:not-last:border-r"
            style={{ "--i": i } as CSSProperties}
          >
            <dt className="text-sm text-muted">
              <span className="absolute top-1/2 left-5 -translate-y-1/2 rounded-control bg-gold-soft p-2.5 text-gold-ink max-sm:hidden">
                <Icon name={icon} />
              </span>
              {term}
            </dt>
            <dd className="font-score text-2xl leading-tight font-extrabold sm:text-3xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {live.length > 0 && (
        <div className="mt-10">
          <MatchShelf
            id="live"
            title="Live now"
            items={live}
            scrolls={phone && live.length > 1}
            className="stagger -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 max-sm:*:w-64 max-sm:*:shrink-0 max-sm:*:snap-start sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 sm:pb-0 lg:grid-cols-3"
          />
        </div>
      )}

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] items-start gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="all">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="all" className="font-display text-xl font-bold">
              Tournaments
            </h2>
            <Chips
              label="Which tournaments"
              options={FILTERS}
              value={filter}
              onChange={setFilter}
            />
          </div>
          {shown.length === 0 && (
            <p className="animate-rise rounded-card border border-dashed border-line-strong px-5 py-10 text-center text-soft">
              No tournaments here right now.
            </p>
          )}
          <ul key={filter} className="space-y-4">
            {shown.map((o, i) => (
              <li
                key={o.view.tournament.slug}
                className="animate-rise"
                style={{ "--i": Math.min(i, 8) } as CSSProperties}
              >
                <TournamentRow overview={o} />
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-10 max-lg:contents">
          {tasks.length > 0 && (
            <section aria-labelledby="tasks" className="max-lg:order-first">
              <h2 id="tasks" className="font-display mb-4 text-xl font-bold">
                Waiting for you
              </h2>
              <ul className="stagger space-y-2">
                {tasks.map((o) => (
                  <li key={o.view.tournament.slug}>
                    <Link
                      href={adminHref(o)}
                      className="flex gap-3 rounded-card border border-warn-line bg-warn-soft p-4 text-sm text-warn-ink transition hover:brightness-97 active:scale-[0.99] dark:hover:brightness-125"
                    >
                      <Icon name={o.phase === "running" ? "alert" : "whistle"} />
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{o.view.tournament.name}</span>
                        {o.task}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {latest.length > 0 && (
            <MatchShelf
              id="latest"
              title="Latest results"
              items={latest}
              className="stagger space-y-4"
            />
          )}
        </div>
      </div>
    </>
  );
}

function TournamentRow({ overview: o }: { overview: Overview }) {
  const { tournament, teams, championTeamId } = o.view;
  const name = teamNamer(o.view);
  return (
    <article className="lift relative rounded-card p-5">
      <div className="flex items-start gap-4">
        <span className="rounded-control bg-sunken p-2.5 text-soft max-sm:hidden">
          <FormatMark format={tournament.format} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 text-lg leading-snug font-bold break-words">
              {/* The whole card opens the tournament; the public page has its own link. */}
              <Link href={adminHref(o)} className="after:absolute after:inset-0 after:rounded-card">
                {tournament.name}
              </Link>
            </h3>
            <StatusBadge status={tournament.status} />
          </div>
          <p className="mt-0.5 text-sm text-muted">
            {tournament.sport}, {teams.length} {teams.length === 1 ? "team" : "teams"}
          </p>
          {o.total > 0 && (
            <div className="mt-4 flex items-center gap-4">
              <Progress done={o.done} of={o.total} className="flex-1" />
              <span className="font-score shrink-0 text-sm font-semibold text-soft">
                {o.done} of {o.total} played
              </span>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
            <p className="min-w-0 text-soft">
              {championTeamId ? (
                <span className="flex items-center gap-1.5 font-bold text-gold-ink">
                  <Icon name="trophy" className="size-4" />
                  {name(championTeamId)}
                </span>
              ) : o.next ? (
                <>
                  Next: {name(o.next.homeTeamId)} and {name(o.next.awayTeamId)}
                  {o.next.scheduledAt && (
                    <>
                      , <KickOffTime iso={o.next.scheduledAt} />
                    </>
                  )}
                </>
              ) : (
                (o.task ?? "No match is waiting to be played.")
              )}
            </p>
            <Link
              href={`/t/${tournament.slug}`}
              aria-label={`Public page of ${tournament.name}`}
              className="relative inline-flex min-h-10 items-center font-bold text-accent underline-offset-4 hover:underline"
            >
              Public page
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * Arrow keys go from card to card. Left to the browser they move a few pixels, and the list, which
 * snaps to its cards, goes straight back to where it was.
 */
function moveByCard(event: KeyboardEvent<HTMLUListElement>) {
  const list = event.currentTarget;
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  // Alt and an arrow is the browser's own "back".
  if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const [first, second] = list.children;
  if (!first || !second) return;
  event.preventDefault();
  const card = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
  list.scrollTo({ left: (Math.round(list.scrollLeft / card) + step) * card });
}

function MatchShelf({
  id,
  title,
  items,
  scrolls = false,
  className,
}: {
  id: string;
  title: string;
  items: Array<{ o: Overview; match: PublicMatch }>;
  /** Wider than the screen: the arrow keys must be able to move it. */
  scrolls?: boolean;
  className: string;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-display mb-4 text-xl font-bold">
        {title}
      </h2>
      <ul
        tabIndex={scrolls ? 0 : undefined}
        onKeyDown={scrolls ? moveByCard : undefined}
        aria-label={scrolls ? `${title}, scroll sideways for more` : undefined}
        className={`focus-visible:-outline-offset-2 ${className}`}
      >
        {items.map(({ o, match }) => (
          <li key={match.id}>
            <p className="mb-1.5 truncate text-sm font-semibold text-soft">
              {o.view.tournament.name}
            </p>
            <MatchCard view={o.view} index={indexMatches(o.view)} match={match} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Not one could be loaded. They are not gone, so this must not look like an empty dashboard. */
function Failed() {
  return (
    <section
      role="alert"
      className="mt-8 rounded-panel border border-line bg-surface px-6 py-14 text-center shadow-card"
    >
      <span className="inline-block rounded-full bg-warn-soft p-4 text-warn-ink">
        <Icon name="alert" />
      </span>
      <h2 className="font-display mt-5 text-2xl font-extrabold">
        Your tournaments could not be loaded
      </h2>
      <p className="mx-auto mt-3 max-w-lg text-soft">
        Your admin links are still saved on this device. Check your connection, then try again.
      </p>
      <Button size="lg" className="mt-7" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </section>
  );
}

function Empty() {
  return (
    <section className="night floodlit relative mt-8 overflow-hidden rounded-panel px-6 py-14 text-center text-fg sm:py-20">
      <CompactLogo className="mx-auto size-24 animate-pop" />
      <h2 className="font-display mt-6 text-2xl font-extrabold sm:text-3xl">
        Your first tournament starts here
      </h2>
      <p className="mx-auto mt-3 max-w-lg text-soft">
        Tournaments you create in this browser are listed on this page. To add one you made on
        another device, open its private admin link here once.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/new?start=scratch" className={buttonClass("gold", "lg")}>
          Start from scratch
        </Link>
        <Link href="/competitions" className={buttonClass("secondary", "lg")}>
          Copy a real competition
        </Link>
      </div>
    </section>
  );
}

function Skeletons() {
  return (
    <div role="status" className="mt-8">
      <span className="sr-only">Loading your tournaments…</span>
      <div className="skeleton h-24 rounded-card!" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-36 rounded-card!" />
          ))}
        </div>
        <div className="skeleton h-64 rounded-card! max-lg:hidden" />
      </div>
    </div>
  );
}
