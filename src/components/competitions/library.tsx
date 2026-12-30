"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Field, Select, TextInput } from "@/components/ui/field";
import { useEarlyChange } from "@/components/use-early-change";
import {
  FILTERS,
  filtersFromQuery,
  NO_FILTERS,
  queryFromFilters,
  search,
  type CompetitionCard,
  type Filters,
} from "@/lib/competition-search";
import { recentCompetitions } from "@/lib/device-store";
import { Labels } from "./verification";

/** All verified in full, of different sports, shapes and sizes. */
const FEATURED = [
  "premier-league",
  "the-hundred",
  "icc-t20-world-cup",
  "wimbledon",
  "mls",
  "volleyball-nations-league",
];

const LABELS: Record<(typeof FILTERS)[number], [label: string, all: string]> = {
  sport: ["Sport", "All sports"],
  country: ["Country", "All countries"],
  region: ["Region", "All regions"],
  category: ["Type", "All types"],
  shape: ["Format", "All formats"],
};

const valuesOf = (all: readonly CompetitionCard[], key: (typeof FILTERS)[number]) =>
  [...new Set(all.flatMap((c) => (key === "country" ? c.countries : c[key])))].sort();

const size = (c: CompetitionCard) =>
  `${c.teams} ${c.sport === "Tennis" ? "players" : "teams"}, ${c.stages} ${c.stages === 1 ? "stage" : "stages"}`;

/** Find a real competition by name or by filter, and open its rules. */
export function Library({ competitions }: { competitions: readonly CompetitionCard[] }) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [recent, setRecent] = useState<string[]>([]);

  /** The newest filters, also when two fields report a change before the next drawing. */
  const latest = useRef(NO_FILTERS);

  // After the first paint, as the page itself is the same for everyone.
  useEffect(() => {
    // Unless something was typed or chosen even before that.
    if (latest.current === NO_FILTERS) {
      latest.current = filtersFromQuery(new URLSearchParams(window.location.search));
      setFilters(latest.current);
    }
    setRecent(recentCompetitions());
  }, []);

  function change(fields: Partial<Filters>) {
    const next = { ...latest.current, ...fields };
    latest.current = next;
    setFilters(next);
    // So that coming back from a competition shows the same list.
    const query = queryFromFilters(next);
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }

  const found = search(competitions, filters);
  const active = queryFromFilters(filters) !== "";
  const chosen = FILTERS.filter((key) => filters[key]).length + (filters.verified ? 1 : 0);
  const pick = (ids: readonly string[]) =>
    ids.flatMap((id) => competitions.filter((c) => c.id === id));
  // Alphabetical, but the best match of a search stays at the top.
  const sports = [...new Set(found.map((c) => c.sport))];
  if (!filters.q.trim()) sports.sort();

  return (
    <div>
      <div
        role="search"
        className="space-y-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6"
      >
        <Field label="Search by name, sport or country">
          {(id) => (
            <div className="relative">
              <Icon
                name="search"
                className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
              />
              <TextInput
                id={id}
                type="search"
                value={filters.q}
                onChange={(e) => change({ q: e.target.value })}
                placeholder="World Cup, IPL, Japan"
                className="h-13! pl-12 text-base!"
              />
            </div>
          )}
        </Field>
        <details className="mb-0 sm:hidden">
          <summary className="cursor-pointer py-3 text-sm font-semibold">
            Filters{chosen > 0 && ` (${chosen} on)`}
          </summary>
          <div className="mt-3">
            <FilterFields competitions={competitions} filters={filters} onChange={change} />
          </div>
        </details>
        <div className="hidden sm:block">
          <FilterFields competitions={competitions} filters={filters} onChange={change} />
        </div>
      </div>

      {!active && (
        <div className="mt-10 space-y-10">
          {recent.length > 0 && <Shelf title="Used on this device" competitions={pick(recent)} />}
          <Shelf title="Good to start with" competitions={pick(FEATURED)} />
        </div>
      )}

      <section aria-labelledby="results" className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="results" className="font-display text-2xl font-extrabold">
            {active ? "Results" : "All competitions"}
          </h2>
          <p role="status" className="text-sm text-soft">
            {found.length} of {competitions.length}
          </p>
        </div>
        {found.length === 0 ? (
          <div className="mt-6 rounded-card border border-dashed border-line-strong px-5 py-10 sm:px-8">
            <p className="font-semibold">No competition matches.</p>
            <p className="mt-1 max-w-prose text-sm text-soft">
              Try fewer filters or another spelling. If it is not here, nobody has read its rules
              for Podium yet, but you can build the same format yourself.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
              <Button variant="secondary" onClick={() => change(NO_FILTERS)}>
                Clear search and filters
              </Button>
              <Link
                href="/new?start=custom"
                className="inline-flex h-10 items-center text-sm font-semibold underline underline-offset-4"
              >
                Design a format
              </Link>
            </div>
          </div>
        ) : (
          sports.map((sport) => (
            <section
              key={sport}
              aria-label={sport}
              className="reveal mt-8 lg:grid lg:grid-cols-[12rem_1fr] lg:gap-x-4"
            >
              <h3 className="font-display py-3 text-lg font-bold">{sport}</h3>
              <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
                {found
                  .filter((c) => c.sport === sport)
                  .map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/competitions/${c.id}`}
                        prefetch={false}
                        className="group grid gap-x-8 gap-y-1 px-5 py-4 transition-colors hover:bg-sunken/60 sm:grid-cols-[minmax(0,1fr)_18rem]"
                      >
                        <span>
                          <span className="font-semibold group-hover:underline">{c.name}</span>
                          <span className="mt-0.5 block text-sm text-soft">{c.summary}</span>
                        </span>
                        <span className="text-sm text-soft">
                          <Labels status={c.status} fidelity={c.fidelity} />
                          <span className="mt-0.5 block tabular-nums">{size(c)}</span>
                          <span className="block">{c.edition}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))
        )}
      </section>
    </div>
  );
}

/** A few competitions as tiles. The list below has them all. */
function Shelf({
  title,
  competitions,
}: {
  title: string;
  competitions: readonly CompetitionCard[];
}) {
  return (
    <section aria-label={title}>
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <ul className="stagger mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {competitions.map((c) => (
          <li key={c.id}>
            <Link
              href={`/competitions/${c.id}`}
              prefetch={false}
              className="lift flex h-full flex-col rounded-card p-5"
            >
              <span className="font-display text-lg leading-snug font-bold">{c.name}</span>
              <span className="mt-1 text-sm text-soft">
                {c.sport}, {size(c)}
              </span>
              <span className="mt-auto pt-3">
                <Labels status={c.status} fidelity={c.fidelity} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FilterFields({
  competitions,
  filters,
  onChange,
}: {
  competitions: readonly CompetitionCard[];
  filters: Filters;
  onChange: (fields: Partial<Filters>) => void;
}) {
  const verified = {
    checked: filters.verified,
    onChange: (e: ChangeEvent<HTMLInputElement>) => onChange({ verified: e.target.checked }),
  };
  const verifiedBox = useEarlyChange<HTMLInputElement>(verified);
  return (
    <div className="grid items-end gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {FILTERS.map((key) => (
        <Field key={key} label={LABELS[key][0]}>
          {(id) => (
            <Select
              id={id}
              value={filters[key]}
              onChange={(e) => onChange({ [key]: e.target.value })}
            >
              <option value="">{LABELS[key][1]}</option>
              {valuesOf(competitions, key).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ))}
      <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-full">
        <input type="checkbox" className="size-4 accent-accent" ref={verifiedBox} {...verified} />
        Only formats whose rules were all reviewed
      </label>
    </div>
  );
}
