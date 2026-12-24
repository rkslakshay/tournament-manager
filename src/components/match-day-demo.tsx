"use client";

import { useState } from "react";
import { Crest } from "@/components/crest";
import { StandingsTable } from "@/components/public/standings-table";
import { Button } from "@/components/ui/button";
import { computeStandings } from "@/engine/standings";
import { DEFAULT_STANDINGS_CONFIG, type Match } from "@/engine/types";
import type { FlowRow } from "@/lib/stage-flow";

const TEAMS = ["Red Lions", "Blue Sharks", "Green Eagles", "Golden Bears"].map((name, i) => ({
  id: name,
  name,
  seed: i + 1,
}));
const RESULTS = [
  ["Red Lions", 2, 0, "Green Eagles"],
  ["Blue Sharks", 1, 0, "Golden Bears"],
  ["Red Lions", 1, 1, "Blue Sharks"],
  ["Green Eagles", 2, 1, "Golden Bears"],
  ["Green Eagles", 3, 0, "Blue Sharks"],
  ["Golden Bears", 2, 1, "Red Lions"],
] as const;
/** Results the visitor finds in the table already. */
const PLAYED = 4;
const PLACES: FlowRow[] = [
  { first: 1, last: 2, places: "1 to 2", text: "Semi-finals", to: "s2", tone: "THROUGH" },
];

const toMatch = (
  [home, homeScore, awayScore, away]: (typeof RESULTS)[number],
  i: number,
): Match => ({
  id: String(i),
  stageId: "demo",
  round: 1,
  position: i + 1,
  bracket: null,
  homeTeamId: home,
  awayTeamId: away,
  homeSource: null,
  awaySource: null,
  status: "FINISHED",
  homeScore,
  awayScore,
  winnerTeamId: homeScore === awayScore ? null : homeScore > awayScore ? home : away,
});

/** Enter a result and see the table follow. An example league, worked out by the real engine. */
export function MatchDayDemo() {
  const [count, setCount] = useState(PLAYED);
  const rows = computeStandings(
    TEAMS,
    RESULTS.slice(0, count).map(toMatch),
    DEFAULT_STANDINGS_CONFIG,
  );
  const next = RESULTS[count];
  return (
    <figure>
      <div className="mb-3 flex min-h-20 flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-card border border-line bg-surface px-4 py-3 shadow-card">
        {next ? (
          <>
            <p
              key={count}
              className="flex animate-pop flex-wrap items-center gap-2 font-semibold max-sm:w-full max-sm:justify-center max-sm:text-sm"
            >
              <Crest name={next[0]} className="text-sm max-sm:hidden" />
              {next[0]}
              <span className="font-score rounded-control bg-sunken px-2.5 py-1 text-lg font-extrabold">
                {next[1]}–{next[2]}
              </span>
              <Crest name={next[3]} className="text-sm max-sm:hidden" />
              {next[3]}
            </p>
            <Button className="max-sm:w-full" onClick={() => setCount(count + 1)}>
              Save the result
            </Button>
          </>
        ) : (
          <>
            <p className="animate-pop font-semibold">The last round turned the table around.</p>
            <Button variant="secondary" onClick={() => setCount(PLAYED)}>
              Play it again
            </Button>
          </>
        )}
      </div>
      <StandingsTable
        title="Saturday League"
        rows={rows}
        teamName={(name) => name}
        places={PLACES}
      />
      <figcaption className="mt-3 text-sm text-muted" aria-live="polite">
        An example, led by {rows[0]?.teamId}. Gold marks who goes through, here and everywhere else.
      </figcaption>
    </figure>
  );
}
