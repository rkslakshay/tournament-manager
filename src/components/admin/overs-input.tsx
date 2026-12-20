import { formatOvers, parseOvers } from "@/engine/net-run-rate";
import type { Innings } from "@/engine/types";

const fieldClass =
  "h-10 shrink-0 rounded-md border border-slate-300 bg-white px-1.5 text-base sm:h-9 sm:text-sm dark:border-slate-700 dark:bg-slate-900";

/** Overs of a match as typed. */
export interface TypedInnings {
  home: { overs: string; allOut: boolean };
  away: { overs: string; allOut: boolean };
  /** Overs a side could bat at most, less than usual after rain. */
  quota: string;
  /** Empty runs mean that the target was not revised. */
  target: { chasing: "home" | "away"; runs: string; overs: string };
}

export function typedInnings(innings: Innings | undefined, overs: number): TypedInnings {
  const side = (s?: { balls: number; allOut: boolean }) => ({
    overs: s ? formatOvers(s.balls) : "",
    allOut: s?.allOut ?? false,
  });
  const { target } = innings ?? {};
  return {
    home: side(innings?.home),
    away: side(innings?.away),
    quota: innings ? formatOvers(innings.quota) : String(overs),
    target: {
      chasing: target?.chasing ?? "away",
      runs: target ? String(target.runs) : "",
      overs: target ? formatOvers(target.balls) : "",
    },
  };
}

/** Typed overs as an `Innings`, or what is wrong with them. */
export function readInnings(typed: TypedInnings): Innings | string {
  const [home, away, quota] = [typed.home.overs, typed.away.overs, typed.quota].map(parseOvers);
  if (home == null || away == null || quota == null)
    return "Enter the overs each side batted, like 20 or 18.3 (18 overs and 3 balls).";
  const innings: Innings = {
    quota,
    home: { balls: home, allOut: typed.home.allOut },
    away: { balls: away, allOut: typed.away.allOut },
  };
  const { chasing, runs, overs } = typed.target;
  if (runs === "" && overs === "") return innings;
  const balls = parseOvers(overs);
  if (!/^[1-9]\d{0,2}$/.test(runs) || balls === null)
    return "Enter the runs needed and the overs to get them in, or leave both empty.";
  return { ...innings, target: { chasing, runs: Number(runs), balls } };
}

/** Overs each side batted, and what rain did to the match. */
export function OversInput({
  value,
  names: [homeName, awayName],
  onChange,
}: {
  value: TypedInnings;
  names: [string, string];
  onChange: (value: TypedInnings) => void;
}) {
  const { target } = value;
  const set = (fields: Partial<TypedInnings>) => onChange({ ...value, ...fields });
  return (
    <div className="space-y-1">
      <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {(["home", "away"] as const).map((side) => {
          const name = side === "home" ? homeName : awayName;
          return (
            <li key={side} className="flex items-center gap-2">
              <label className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:flex-initial">
                <span className="truncate">{name} overs</span>
                <Small
                  value={value[side].overs}
                  placeholder={value.quota}
                  onChange={(overs) => set({ [side]: { ...value[side], overs } })}
                />
              </label>
              <label className="flex min-h-10 shrink-0 items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={value[side].allOut}
                  onChange={(e) => set({ [side]: { ...value[side], allOut: e.target.checked } })}
                  className="size-4 accent-accent-600"
                />
                all out
                <span className="sr-only">, {name}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <details open={target.runs !== ""}>
        <summary className="cursor-pointer py-2.5 text-slate-600 sm:py-1.5 dark:text-slate-300">
          Shortened by rain
        </summary>
        <div className="grid gap-x-6 gap-y-2 pb-1 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-2 sm:justify-start">
            Overs a side
            <Small value={value.quota} onChange={(quota) => set({ quota })} />
          </label>
          <label className="flex items-center justify-between gap-2 sm:justify-start">
            Batted second
            <select
              value={target.chasing}
              onChange={(e) =>
                set({ target: { ...target, chasing: e.target.value as "home" | "away" } })
              }
              className={`${fieldClass} w-40`}
            >
              <option value="home">{homeName}</option>
              <option value="away">{awayName}</option>
            </select>
          </label>
          <label className="flex items-center justify-between gap-2 sm:justify-start">
            Revised target, runs
            <Small value={target.runs} onChange={(runs) => set({ target: { ...target, runs } })} />
          </label>
          <label className="flex items-center justify-between gap-2 sm:justify-start">
            in how many overs
            <Small
              value={target.overs}
              onChange={(overs) => set({ target: { ...target, overs } })}
            />
          </label>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Podium does not work out a revised target. Take it from the umpires.
        </p>
      </details>
    </div>
  );
}

function Small({
  value,
  placeholder,
  onChange,
}: {
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      inputMode="decimal"
      value={value}
      placeholder={placeholder}
      maxLength={5}
      onChange={(e) => onChange(e.target.value.replace(",", "."))}
      className={`${fieldClass} w-16 text-center tabular-nums placeholder:text-slate-400`}
    />
  );
}
