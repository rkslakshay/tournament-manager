"use client";

import type { CSSProperties } from "react";
import { Crest } from "@/components/crest";
import { Roll } from "@/components/motion";
import { useMoves } from "@/components/use-moves";
import type { PublicStandingRow } from "@/lib/public-view";
import type { FlowRow } from "@/lib/stage-flow";
import { cn } from "@/lib/cn";

interface Props {
  title: string;
  rows: PublicStandingRow[];
  teamName: (teamId: string) => string;
  /** What places lead to, from `placesOf`. */
  places?: readonly FlowRow[];
  /** Teams that left the tournament. */
  withdrawn?: ReadonlySet<string>;
  /** Leave out the column for draws where there are none. */
  draws?: boolean;
  /** Show the net run rate in place of the difference. */
  runRate?: boolean;
  /** Show how many of the points are bonus points. */
  bonus?: boolean;
  /** What a reader should know besides, such as a deduction and its reason. */
  notes?: readonly string[];
  /** Makes the names buttons that show a team. */
  onTeam?: (teamId: string) => void;
}

/** Columns marked `wide` are hidden on phones so points stay visible without scrolling. */
interface Column {
  key:
    | ("played" | "won" | "drawn" | "lost" | "goalsFor" | "goalsAgainst")
    | ("goalDifference" | "netRunRate" | "bonus");
  short: string;
  long: string;
  wide?: boolean;
}
const RUN_RATE: Column = { key: "netRunRate", short: "NRR", long: "Net run rate" };
const BONUS: Column = {
  key: "bonus",
  short: "BP",
  long: "Bonus points, included in the points",
  wide: true,
};
const COLUMNS: readonly Column[] = [
  { key: "played", short: "P", long: "Played" },
  { key: "won", short: "W", long: "Won" },
  { key: "drawn", short: "D", long: "Drawn" },
  { key: "lost", short: "L", long: "Lost" },
  { key: "goalsFor", short: "F", long: "Scored", wide: true },
  { key: "goalsAgainst", short: "A", long: "Conceded", wide: true },
  { key: "goalDifference", short: "+/−", long: "Difference" },
];

function cell(row: PublicStandingRow, key: Column["key"]): string | number {
  if (key === "netRunRate") return signed(row.netRunRate ?? 0, 3);
  return key === "goalDifference" ? signed(row.goalDifference, 0) : row[key];
}

/** "+1.250", "−0.400", "0.000", as tables print them. */
function signed(n: number, digits: number): string {
  const text = Math.abs(n).toFixed(digits);
  return Number(text) === 0 ? text : `${n > 0 ? "+" : "−"}${text}`;
}

const BARS: Record<FlowRow["tone"], string> = {
  WINNER: "bg-gold",
  THROUGH: "bg-gold",
  ZONE_DOWN: "bg-danger",
  OUT: "bg-transparent",
};

/** League table. Places that lead somewhere have a bar, explained in words under the table. */
export function StandingsTable({
  title,
  rows,
  teamName,
  places = [],
  withdrawn,
  draws = true,
  runRate = false,
  bonus = false,
  notes = [],
  onTeam,
}: Props) {
  const body = useMoves<HTMLTableSectionElement>(rows.map((r) => r.teamId).join(), true);
  const withBuchholz = rows.some((r) => r.buchholz !== undefined);
  // The smallest phones leave out P, to keep a name and the points in view: it is W, D and L together.
  const crowded = draws || withBuchholz || runRate;
  const columns = [
    ...COLUMNS.filter(
      (c) => (draws || c.key !== "drawn") && (!runRate || c.key !== "goalDifference"),
    ).map((c) =>
      runRate && c.key === "drawn" ? { ...c, short: "T", long: "Tied or no result" } : c,
    ),
    ...(runRate ? [RUN_RATE] : []),
    ...(bonus ? [BONUS] : []),
  ];
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="font-display px-4 pt-4 pb-3 text-left text-lg font-bold sm:px-5">
            {title}
          </caption>
          <thead className="text-xs text-muted">
            <tr className="border-y border-line bg-sunken/60">
              <th scope="col" className="w-9 py-2 pr-1 pl-4 text-left font-medium sm:w-12">
                <abbr title="Position" className="no-underline">
                  #
                </abbr>
              </th>
              <th scope="col" className="py-2 pr-0.5 pl-1 text-left font-medium sm:px-2">
                Team
              </th>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "w-6 px-0.5 py-2 text-right font-medium whitespace-nowrap sm:w-10 sm:px-2",
                    c.wide && "hidden sm:table-cell",
                    crowded && c.key === "played" && "max-[360px]:hidden",
                  )}
                >
                  <abbr title={c.long} className="no-underline">
                    {c.short}
                  </abbr>
                </th>
              ))}
              {withBuchholz && (
                <th scope="col" className="px-1 py-2 text-right font-medium sm:w-12 sm:px-2">
                  <abbr title="Buchholz: sum of opponents' points" className="no-underline">
                    BH
                  </abbr>
                </th>
              )}
              <th
                scope="col"
                className="w-11 py-2 pr-4 pl-1 text-right font-medium sm:w-14 sm:pr-5 sm:pl-2"
              >
                <abbr title="Points" className="no-underline">
                  Pts
                </abbr>
              </th>
            </tr>
          </thead>
          <tbody ref={body}>
            {rows.map((row, i) => {
              const place = places.find((p) => p.first <= row.rank && row.rank <= p.last);
              return (
                <tr
                  key={row.teamId}
                  data-move={row.teamId}
                  style={{ "--i": Math.min(i, 12) } as CSSProperties}
                  className="relative animate-rise border-b border-line transition-colors last:border-0 hover:bg-sunken/50"
                >
                  <td className="font-score relative py-3 pr-1 pl-4 text-base sm:pl-5">
                    {place && (
                      <span
                        aria-hidden
                        className={`absolute inset-y-0 left-0 w-1 ${BARS[place.tone]}`}
                      />
                    )}
                    <span className={place ? "font-bold" : "text-muted"}>{row.rank}</span>
                  </td>
                  <th
                    scope="row"
                    className="py-3 pr-0.5 pl-1 text-left leading-snug font-semibold wrap-anywhere sm:px-2"
                  >
                    <Crest
                      name={teamName(row.teamId)}
                      className="mr-2.5 align-middle text-xs max-[420px]:hidden"
                    />
                    {onTeam ? (
                      <button
                        type="button"
                        onClick={() => onTeam(row.teamId)}
                        className="-my-2.5 inline-flex min-h-10 items-center py-2.5 text-left underline-offset-4 hover:text-accent hover:underline"
                      >
                        {teamName(row.teamId)}
                      </button>
                    ) : (
                      teamName(row.teamId)
                    )}
                    {withdrawn?.has(row.teamId) && (
                      <span className="ml-2 text-xs font-normal text-muted">withdrawn</span>
                    )}
                    {place && <span className="sr-only"> ({place.text})</span>}
                  </th>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-0.5 py-3 text-right whitespace-nowrap text-soft tabular-nums sm:px-2",
                        c.wide && "hidden sm:table-cell",
                        crowded && c.key === "played" && "max-[360px]:hidden",
                      )}
                    >
                      {cell(row, c.key)}
                    </td>
                  ))}
                  {withBuchholz && (
                    <td className="px-1 py-3 text-right text-soft tabular-nums sm:px-2">
                      {row.buchholz}
                    </td>
                  )}
                  <td className="font-score py-3 pr-4 pl-1 text-right text-lg leading-none font-extrabold sm:pr-5 sm:pl-2">
                    <Roll value={String(row.points).replace("-", "−")} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {places.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line px-4 py-3 text-xs text-soft sm:px-5">
          {places.map((p) => (
            <li key={p.places + p.text} className="flex items-center gap-2">
              <span aria-hidden className={`h-3 w-1 rounded ${BARS[p.tone]}`} />
              {p.places}: {p.text}
            </li>
          ))}
        </ul>
      )}
      {notes.length > 0 && (
        <ul className="space-y-1 border-t border-line px-4 py-3 sm:px-5 text-xs text-soft">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
