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
  runRate = false,
  bonus = false,
  notes = [],
  onTeam,
}: Props) {
  const withBuchholz = rows.some((r) => r.buchholz !== undefined);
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
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="px-4 pt-3 pb-2 text-left text-base font-semibold">{title}</caption>
          <thead className="text-xs text-slate-500 dark:text-slate-400">
            <tr className="border-b border-slate-200 dark:border-slate-800">
              <th scope="col" className="w-10 py-2 pr-1 pl-4 text-left font-medium sm:w-12">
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
                  className={cn(
                    "w-8 px-1 py-2 text-right font-medium sm:w-10 sm:px-2",
                    c.wide && "hidden sm:table-cell",
                  )}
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
                  <td className="relative py-2.5 pr-1 pl-4 tabular-nums">
                    {place && (
                      <span
                        aria-hidden
                        className={`absolute inset-y-1 left-0 w-1 rounded-r ${BARS[place.tone]}`}
                      />
                    )}
                    <span className={place ? "font-semibold" : ""}>{row.rank}</span>
                  </td>
                  <th scope="row" className="px-2 py-2.5 text-left font-medium whitespace-nowrap">
                    {onTeam ? (
                      <button
                        type="button"
                        onClick={() => onTeam(row.teamId)}
                        className="-my-2.5 min-h-10 py-2.5 text-left underline-offset-2 hover:underline"
                      >
                        {teamName(row.teamId)}
                      </button>
                    ) : (
                      teamName(row.teamId)
                    )}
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
                      className={cn(
                        "px-1 py-2.5 text-right tabular-nums sm:px-2",
                        c.wide && "hidden sm:table-cell",
                      )}
                    >
                      {cell(row, c.key)}
                    </td>
                  ))}
                  {withBuchholz && (
                    <td className="px-2 py-2.5 text-right tabular-nums">{row.buchholz}</td>
                  )}
                  <td className="py-2.5 pr-4 pl-2 text-right font-bold tabular-nums">
                    {String(row.points).replace("-", "−")}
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
      {notes.length > 0 && (
        <ul className="space-y-1 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
