import type { PublicStandingRow } from "@/lib/public-view";
import type { FlowRow } from "@/lib/stage-flow";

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
}

/** Columns marked `wide` are hidden on phones so points stay visible without scrolling. */
const COLUMNS: ReadonlyArray<{
  key: "played" | "won" | "drawn" | "lost" | "goalsFor" | "goalsAgainst" | "goalDifference";
  short: string;
  long: string;
  wide?: boolean;
}> = [
  { key: "played", short: "P", long: "Played" },
  { key: "won", short: "W", long: "Won" },
  { key: "drawn", short: "D", long: "Drawn" },
  { key: "lost", short: "L", long: "Lost" },
  { key: "goalsFor", short: "F", long: "Scored", wide: true },
  { key: "goalsAgainst", short: "A", long: "Conceded", wide: true },
  { key: "goalDifference", short: "+/−", long: "Difference" },
];

const BARS: Record<FlowRow["tone"], string> = {
  WINNER: "bg-gold-500",
  THROUGH: "bg-gold-500",
  ZONE_DOWN: "bg-red-600 dark:bg-red-400",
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
}: Props) {
  const withBuchholz = rows.some((r) => r.buchholz !== undefined);
  const columns = COLUMNS.filter((c) => draws || c.key !== "drawn");
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="px-4 pt-3 pb-2 text-left text-base font-semibold">{title}</caption>
          <thead className="text-xs text-slate-500 dark:text-slate-400">
            <tr className="border-b border-slate-200 dark:border-slate-800">
              <th scope="col" className="w-12 py-2 pr-2 pl-4 text-left font-medium">
                <abbr title="Position" className="no-underline">
                  #
                </abbr>
              </th>
              <th scope="col" className="px-2 py-2 text-left font-medium">
                Team
              </th>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`w-10 px-2 py-2 text-right font-medium ${c.wide ? "hidden sm:table-cell" : ""}`}
                >
                  <abbr title={c.long} className="no-underline">
                    {c.short}
                  </abbr>
                </th>
              ))}
              {withBuchholz && (
                <th scope="col" className="w-12 px-2 py-2 text-right font-medium">
                  <abbr title="Buchholz: sum of opponents' points" className="no-underline">
                    BH
                  </abbr>
                </th>
              )}
              <th scope="col" className="w-14 py-2 pr-4 pl-2 text-right font-medium">
                <abbr title="Points" className="no-underline">
                  Pts
                </abbr>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const place = places.find((p) => p.first <= row.rank && row.rank <= p.last);
              return (
                <tr
                  key={row.teamId}
                  className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                >
                  <td className="relative py-2.5 pr-2 pl-4 tabular-nums">
                    {place && (
                      <span
                        aria-hidden
                        className={`absolute inset-y-1 left-0 w-1 rounded-r ${BARS[place.tone]}`}
                      />
                    )}
                    <span className={place ? "font-semibold" : ""}>{row.rank}</span>
                  </td>
                  <th scope="row" className="px-2 py-2.5 text-left font-medium whitespace-nowrap">
                    {teamName(row.teamId)}
                    {withdrawn?.has(row.teamId) && (
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        withdrawn
                      </span>
                    )}
                    {place && <span className="sr-only"> ({place.text})</span>}
                  </th>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-2 py-2.5 text-right tabular-nums ${c.wide ? "hidden sm:table-cell" : ""}`}
                    >
                      {c.key === "goalDifference" && row.goalDifference > 0
                        ? `+${row.goalDifference}`
                        : row[c.key]}
                    </td>
                  ))}
                  {withBuchholz && (
                    <td className="px-2 py-2.5 text-right tabular-nums">{row.buchholz}</td>
                  )}
                  <td className="py-2.5 pr-4 pl-2 text-right font-bold tabular-nums">
                    {row.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {places.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          {places.map((p) => (
            <li key={p.places + p.text} className="flex items-center gap-2">
              <span aria-hidden className={`h-3 w-1 rounded ${BARS[p.tone]}`} />
              {p.places}: {p.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
