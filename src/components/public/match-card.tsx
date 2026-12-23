import { Crest } from "@/components/crest";
import { KickOffTime } from "@/components/kick-off-time";
import { Arrive, Roll } from "@/components/motion";
import { LiveMark } from "@/components/live-mark";
import { formatOvers } from "@/engine/net-run-rate";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import { sportProfile, type SportProfile } from "@/lib/sports";
import { isAutoDecided, slotText, type MatchInfo } from "@/lib/view-model";

interface Props {
  view: PublicView;
  index: Map<string, MatchInfo>;
  match: PublicMatch;
  compact?: boolean;
  /** The match for the title. */
  final?: boolean;
  /** A team to point out. */
  highlight?: string | null;
}

/** One match: teams, score or kick-off time, and a status that never relies on colour alone. */
export function MatchCard({
  view,
  index,
  match,
  compact = false,
  final = false,
  highlight = null,
}: Props) {
  const home = slotText(view, index, match, "home");
  const away = slotText(view, index, match, "away");
  const venue = view.venues.find((v) => v.id === match.venueId)?.name;
  const finished = match.status === "FINISHED";
  const walkover = isAutoDecided(match);
  const { innings, bonus } = match.details ?? {};
  const played = match.decidedBy !== "NO_RESULT";
  const live = match.status === "LIVE";
  const lit = highlight !== null && [match.homeTeamId, match.awayTeamId].includes(highlight);

  return (
    <div
      className={`rounded-card border bg-surface shadow-card transition-[border-color,box-shadow] duration-500 ${live ? "border-live ring-1 ring-live" : final || lit ? "border-gold ring-1 ring-gold" : "border-line"} ${compact ? "h-full px-3 py-2" : "px-4 py-3"}`}
    >
      <div
        className={`flex items-center justify-between gap-2 text-xs text-muted ${compact ? "mb-1" : "mb-2"}`}
      >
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
          <div
            key={i}
            data-team={side.teamId ?? undefined}
            className={`flex items-center justify-between gap-2 ${compact ? "h-7 text-sm" : "min-h-8"} ${finished && match.winnerTeamId && !won ? "text-muted" : ""}`}
          >
            <Arrive id={side.teamId} className="flex min-w-0 items-center gap-2">
              {side.teamId ? (
                <Crest name={side.name} className={compact ? "text-[0.65rem]" : "text-xs"} />
              ) : (
                <span
                  aria-hidden
                  className={`shrink-0 rounded-full border border-dashed border-line-strong ${compact ? "size-[1.1rem]" : "size-5"}`}
                />
              )}
              <span
                // Holds the hidden word below: clipped with the name, it cannot widen the page.
                className={`relative truncate ${won ? "font-bold" : ""} ${side.teamId ? "" : "text-muted"}`}
              >
                {side.name}
                {won && <span className="sr-only"> (winner)</span>}
              </span>
            </Arrive>
            <span
              className={`font-score shrink-0 ${compact ? "text-base" : "text-lg"} ${won ? "font-extrabold" : "font-semibold"}`}
            >
              {!compact && side.batted && (
                <span className="mr-2 text-xs font-normal text-muted">
                  {side.batted.allOut ? "all out, " : ""}
                  {formatOvers(side.batted.balls)} ov
                </span>
              )}
              {!compact && side.bonus ? (
                <span className="mr-2 text-xs font-normal text-muted">+{side.bonus} bonus</span>
              ) : null}
              <Roll value={played ? (side.score ?? "") : ""} />
            </span>
          </div>
        );
      })}
      {!compact && !finished && match.scheduledAt && (
        <p className="mt-2 text-xs text-muted">
          <KickOffTime iso={match.scheduledAt} />
          {venue && `, ${venue}`}
        </p>
      )}
      {!compact && innings?.target && (
        <p className="mt-2 text-xs text-muted">
          {innings.target.chasing === "home" ? home : away} needed {innings.target.runs} from{" "}
          {formatOvers(innings.target.balls)} overs
        </p>
      )}
      {!compact && match.games && (
        <p className="mt-2 text-xs tabular-nums text-muted">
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
  if (match.status === "LIVE") return <LiveMark />;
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
