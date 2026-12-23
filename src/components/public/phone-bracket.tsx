import { useEffect, useRef, useState } from "react";
import type { PublicMatch, PublicStage, PublicView } from "@/lib/public-view";
import { roundsOf, type MatchInfo } from "@/lib/view-model";
import { MatchCard } from "./match-card";

/**
 * A bracket for narrow screens: one round at a time, chosen by name, with the match each winner
 * (and in a double elimination each loser) goes on to. Opens at the round being played.
 */
export function PhoneBracket({
  view,
  index,
  stage,
}: {
  view: PublicView;
  index: Map<string, MatchInfo>;
  stage: PublicStage;
}) {
  const rounds = roundsOf(view, stage).map((r) => ({
    ...r,
    title:
      r.matches[0]?.bracket === "LOSERS"
        ? `Second chance, ${r.title.replace(/^Losers /i, "").toLowerCase()}`
        : r.title,
  }));
  const current = Math.max(
    0,
    rounds.findIndex((r) => r.matches.some((m) => m.status !== "FINISHED")),
  );
  const over = rounds.every((r) => r.matches.every((m) => m.status === "FINISHED"));
  const [picked, setPicked] = useState<number | null>(null);
  const at = Math.min(picked ?? (over ? rounds.length - 1 : current), rounds.length - 1);
  const round = rounds[at];
  /** Rounds come from the side they are on. */
  const [shown, setShown] = useState({ at, enter: "animate-rise" });
  if (shown.at !== at) setShown({ at, enter: at > shown.at ? "animate-forward" : "animate-back" });
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Not scrollIntoView, which would move the page as well.
    const row = chips.current;
    const chip = row?.children[at] as HTMLElement | undefined;
    if (row && chip)
      row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2 });
  }, [at]);
  if (!round) return null;

  /** The match that takes the winner or the loser of this one. */
  const goesTo = (match: PublicMatch, type: "winner" | "loser") =>
    stage.matches.find((m) =>
      [m.homeSource, m.awaySource].some((s) => s?.type === type && s.matchId === match.id),
    );

  return (
    <div className="-mx-4 overflow-x-clip px-4">
      <div
        ref={chips}
        role="group"
        aria-label="Rounds"
        className="relative -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-3"
      >
        {rounds.map((r, i) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={i === at}
            onClick={() => setPicked(i)}
            className={`min-h-11 shrink-0 snap-center rounded-full border px-4 text-sm font-semibold transition active:scale-[0.97] ${
              i === at ? "border-gold bg-gold text-navy" : "border-line-strong bg-surface"
            }`}
          >
            {r.title}
          </button>
        ))}
      </div>
      <h3 className="sr-only">{round.title}</h3>
      <ol key={at} className={`${shown.enter} space-y-4`}>
        {round.matches.map((match) => {
          const winner = goesTo(match, "winner");
          const loser = goesTo(match, "loser");
          const label = (m: PublicMatch) => index.get(m.id)?.label;
          return (
            <li key={match.id} className="text-base">
              <MatchCard
                view={view}
                index={index}
                match={match}
                final={!winner && match.position === 1 && at === rounds.length - 1}
              />
              {(winner || loser) && (
                <p className="ml-4 border-l-2 border-gold py-2 pl-3 text-xs text-soft">
                  {[
                    winner && `Winner to ${label(winner)}`,
                    loser && `${winner ? "loser" : "Loser"} to ${label(loser)}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex justify-between gap-3">
        <Step to={rounds[at - 1]?.title} word="Before" onClick={() => setPicked(at - 1)} />
        <Step to={rounds[at + 1]?.title} word="Next" onClick={() => setPicked(at + 1)} />
      </div>
    </div>
  );
}

function Step({ to, word, onClick }: { to?: string; word: string; onClick: () => void }) {
  if (!to) return <span />;
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-control px-2 text-left text-sm font-semibold text-accent"
    >
      {word}: {to}
    </button>
  );
}
