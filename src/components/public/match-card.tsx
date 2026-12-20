import { KickOffTime } from "@/components/kick-off-time";
import { formatOvers } from "@/engine/net-run-rate";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import { sportProfile, type SportProfile } from "@/lib/sports";
import { isAutoDecided, slotText, type MatchInfo } from "@/lib/view-model";

interface Props {
  view: PublicView;
  index: Map<string, MatchInfo>;
  match: PublicMatch;
  compact?: boolean;
}

/** One match: teams, score or kick-off time, and a status that never relies on colour alone. */
export function MatchCard({ view, index, match, compact = false }: Props) {
  const home = slotText(view, index, match, "home");
  const away = slotText(view, index, match, "away");
  const venue = view.venues.find((v) => v.id === match.venueId)?.name;
  const finished = match.status === "FINISHED";
  const walkover = isAutoDecided(match);
  const { innings, bonus } = match.details ?? {};
  const played = match.decidedBy !== "NO_RESULT";
  const known = (teamId: string | null) => teamId !== null;

  return (
    <div
      className={`rounded-md border bg-white dark:bg-slate-900 ${match.status === "LIVE" ? "border-accent-500" : "border-slate-200 dark:border-slate-800"} ${compact ? "px-2 py-1.5" : "px-3 py-2"}`}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>{index.get(match.id)?.label}</span>
        <StatusLabel
          match={match}
          walkover={walkover}
          sport={sportProfile(view.tournament.sport)}
        />
      </div>
      {[
        {
          name: home,
          teamId: match.homeTeamId,
          score: match.homeScore,
          batted: innings?.home,
          bonus: bonus?.home,
        },
        {
          name: away,
          teamId: match.awayTeamId,
          score: match.awayScore,
          batted: innings?.away,
          bonus: bonus?.away,
        },
      ].map((side, i) => {
        const won = finished && side.teamId !== null && side.teamId === match.winnerTeamId;
        return (
          <div key={i} className="flex items-center justify-between gap-2">
            <span
              className={`truncate ${won ? "font-bold" : ""} ${known(side.teamId) ? "" : "italic text-slate-500 dark:text-slate-400"}`}
            >
              {side.name}
              {won && <span className="sr-only"> (winner)</span>}
            </span>
            <span className={`shrink-0 tabular-nums ${won ? "font-bold" : ""}`}>
              {!compact && side.batted && (
                <span className="mr-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                  {side.batted.allOut ? "all out, " : ""}
                  {formatOvers(side.batted.balls)} ov
                </span>
              )}
              {!compact && side.bonus ? (
                <span className="mr-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                  +{side.bonus} bonus
                </span>
              ) : null}
              {played ? (side.score ?? "") : ""}
            </span>
          </div>
        );
      })}
      {!compact && !finished && match.scheduledAt && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          <KickOffTime iso={match.scheduledAt} />
          {venue && `, ${venue}`}
        </p>
      )}
      {!compact && innings?.target && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {innings.target.chasing === "home" ? home : away} needed {innings.target.runs} from{" "}
          {formatOvers(innings.target.balls)} overs
        </p>
      )}
      {!compact && match.games && (
        <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
          <span className="sr-only">Game scores: </span>
          {match.games.map((g) => `${g.home}–${g.away}`).join(", ")}
        </p>
      )}
    </div>
  );
}

function StatusLabel({
  match,
  walkover,
  sport,
}: {
  match: PublicMatch;
  walkover: boolean;
  sport: SportProfile;
}) {
  if (match.status === "LIVE") {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-accent-700 dark:text-accent-500">
        <span
          aria-hidden
          className="h-2 w-2 rounded-full motion-safe:animate-pulse bg-accent-600"
        />
        Live
      </span>
    );
  }
  if (walkover) return <span>{match.winnerTeamId ? "Bye" : "Not needed"}</span>;
  if (match.decidedBy === "WALKOVER") {
    return (
      <span>
        <abbr title="Walkover: the opponent forfeited">W/O</abbr>
      </span>
    );
  }
  if (match.decidedBy === "AWAY_GOALS") {
    return (
      <span>
        <abbr title="Level on total score, won on goals scored away">Away goals</abbr>
      </span>
    );
  }
  if (match.decidedBy === "EXTRA_TIME") {
    return (
      <span>
        <abbr title={`After ${(sport.extraTime ?? "extra time").toLowerCase()}`}>
          {sport.extraTime === "Overtime" ? "OT" : "AET"}
        </abbr>
      </span>
    );
  }
  if (match.decidedBy === "PENALTIES") {
    return (
      <span>
        {sport.shootout === "Penalties" ? (
          <abbr title="Won on penalties">Pens</abbr>
        ) : (
          sport.shootout
        )}
      </span>
    );
  }
  if (match.decidedBy === "NO_RESULT") return <span>No result</span>;
  if (match.decidedBy === "REVISED_TARGET") return <span>Revised target</span>;
  if (match.status === "FINISHED") return <span>FT</span>;
  return null;
}
