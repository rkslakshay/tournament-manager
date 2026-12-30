"use client";

import { useState, type FormEvent } from "react";
import { Crest } from "@/components/crest";
import { LiveMark } from "@/components/live-mark";
import { KickOffTime } from "@/components/kick-off-time";
import { Button } from "@/components/ui/button";
import { inningsProblem } from "@/engine/net-run-rate";
import { decideTie, winsNeeded, type TieRule } from "@/engine/tie";
import type { Game, Innings } from "@/engine/types";
import type { PublicStage, PublicView } from "@/lib/public-view";
import { decideResult, marginOf, type PlayedDecision } from "@/lib/result-rules";
import { sportProfile } from "@/lib/sports";
import { allowsDraws, isAutoDecided, slotText, type MatchInfo } from "@/lib/view-model";
import { OversInput, readInnings, typedInnings } from "./overs-input";

/** A score, or the games of a match that has several. */
export type ResultEntry = {
  decidedBy?: PlayedDecision;
  winnerTeamId?: string;
  innings?: Innings;
  bonus?: { home: number; away: number };
} & (
  | { homeScore: number; awayScore: number; games?: undefined }
  | { games: Game[]; homeScore?: undefined; awayScore?: undefined }
  /** Abandoned. */
  | { games?: undefined; homeScore?: undefined; awayScore?: undefined }
);

interface Props {
  view: PublicView;
  index: Map<string, MatchInfo>;
  info: MatchInfo;
  stage: PublicStage;
  saving: boolean;
  onSave: (result: ResultEntry) => void;
  onToggleLive: () => void;
  /** Left out for those who may only enter results. */
  onForfeit?: () => void;
  onClear?: () => void;
}

interface TypedGame {
  home: string;
  away: string;
}
type SeveralRule = Exclude<TieRule, { type: "SINGLE" }>;

const EMPTY: TypedGame = { home: "", away: "" };
const smallSelect =
  "h-10 rounded-control border border-field bg-surface px-1.5 text-base sm:h-8 sm:text-sm";

/** A whole number from 0, or null. */
function parseScore(text: string): number | null {
  return /^\d{1,3}$/.test(text.trim()) ? Number(text) : null;
}

/** Typed games as numbers, leaving out empty ones. Null when something is not a score. */
function parseGames(typed: readonly TypedGame[]): Game[] | null {
  const used = typed.filter((g) => g.home !== "" || g.away !== "");
  const games = used.map((g) => ({ home: parseScore(g.home), away: parseScore(g.away) }));
  return games.every((g): g is Game => g.home !== null && g.away !== null) ? games : null;
}

/** One match to enter, correct, forfeit or clear. */
export function ResultRow({
  view,
  index,
  info,
  stage,
  saving,
  onSave,
  onToggleLive,
  onForfeit,
  onClear,
}: Props) {
  const { match } = info;
  const { rule, homeTeamId, awayTeamId } = match;
  const sport = sportProfile(view.tournament.sport);
  const played = match.decidedBy !== "NO_RESULT";
  const [home, setHome] = useState((played && match.homeScore?.toString()) || "");
  const [away, setAway] = useState((played && match.awayScore?.toString()) || "");
  const [games, setGames] = useState<TypedGame[]>(
    (match.games ?? []).map((g) => ({ home: String(g.home), away: String(g.away) })),
  );
  const [error, setError] = useState<string | null>(null);
  const [decidedBy, setDecidedBy] = useState<PlayedDecision>(
    match.decidedBy === "EXTRA_TIME" || match.decidedBy === "PENALTIES"
      ? match.decidedBy
      : "REGULAR",
  );
  const { overs, bonus } = view.tournament.rules;
  const [innings, setInnings] = useState(typedInnings(match.details?.innings, overs ?? 20));
  const [bonusPoints, setBonusPoints] = useState(match.details?.bonus ?? { home: 0, away: 0 });
  const [penaltyWinner, setPenaltyWinner] = useState(
    match.decidedBy === "PENALTIES" ? (match.winnerTeamId ?? "") : "",
  );
  const homeName = slotText(view, index, match, "home");
  const awayName = slotText(view, index, match, "away");
  const venue = view.venues.find((v) => v.id === match.venueId)?.name;

  if (homeTeamId === null || awayTeamId === null || isAutoDecided(match)) {
    return (
      <li
        data-move={match.id}
        className="flex items-center justify-between gap-3 py-2.5 text-sm text-muted"
      >
        <span className="truncate">
          {homeName} vs {awayName}
        </span>
        <span className="shrink-0 text-xs">
          {isAutoDecided(match)
            ? match.winnerTeamId
              ? "Advances on a bye"
              : "Not needed"
            : "Waiting"}
        </span>
      </li>
    );
  }

  const teams = { homeTeamId, awayTeamId };
  const draws = allowsDraws(view, stage);
  const single = rule.type === "SINGLE";
  const inOvers = single && overs !== null;
  const level = parseScore(home) !== null && parseScore(home) === parseScore(away);
  // A series is decided by its games alone; a score or two legs can be level.
  const asksHow = (single && !draws) || rule.type === "TWO_LEGS" || (inOvers && level);
  const mostBonus = stage.standings === null ? 0 : (bonus?.manual ?? 0);
  const winnerTeamId = decidedBy === "PENALTIES" && penaltyWinner ? penaltyWinner : undefined;

  function scoreEntry(): ResultEntry | string {
    const [homeScore, awayScore] = [parseScore(home), parseScore(away)];
    if (homeScore === null || awayScore === null) return "Enter both scores as whole numbers.";
    // Outside a table nothing needs the overs, so they can be left out.
    const batted =
      inOvers && (stage.standings !== null || innings.home.overs || innings.away.overs)
        ? readInnings(innings)
        : undefined;
    if (typeof batted === "string") return batted;
    const score = { homeScore, awayScore };
    const claim = {
      ...score,
      decidedBy: asksHow ? decidedBy : undefined,
      winnerTeamId: asksHow ? winnerTeamId : undefined,
    };
    const decision = decideResult({ ...claim, target: batted?.target }, match, draws, inOvers);
    if (!decision.ok) return decision.message;
    const problem =
      batted &&
      inningsProblem(
        batted,
        { home: homeScore, away: awayScore },
        marginOf({ ...score, target: batted.target }),
      );
    return problem ? `${problem}.` : { ...claim, innings: batted };
  }

  function gamesEntry(several: SeveralRule): ResultEntry | string {
    const parsed = parseGames(games);
    if (!parsed?.length) return "Enter both scores of every game as whole numbers.";
    const extraTime = decidedBy === "EXTRA_TIME";
    const outcome = decideTie(
      several,
      { games: parsed, extraTime, penaltiesWinnerId: winnerTeamId },
      teams,
    );
    if (outcome.state === "INVALID") return outcome.message;
    return { games: parsed, decidedBy: asksHow ? decidedBy : undefined, winnerTeamId };
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const entry = rule.type === "SINGLE" ? scoreEntry() : gamesEntry(rule);
    if (typeof entry === "string") return setError(entry);
    setError(null);
    onSave(mostBonus > 0 ? { ...entry, bonus: bonusPoints } : entry);
  }

  const done = match.status === "FINISHED";
  /** With nothing but two scores to fill in, the button fits on their line. */
  const inline = single && !inOvers && mostBonus === 0;
  const bold = (teamId: string) => (done && match.winnerTeamId === teamId ? "font-bold" : "");
  const save = (
    <Button
      type="submit"
      variant={done ? "secondary" : "primary"}
      disabled={saving}
      busy={saving}
      className={inline ? "max-sm:col-span-2 sm:order-2" : "max-sm:w-full"}
    >
      {saving ? "Saving…" : done ? "Update" : "Save"}
    </Button>
  );
  return (
    <li
      data-move={match.id}
      className={`rounded-control border px-3 py-2.5 transition-colors sm:px-4 ${match.status === "LIVE" ? "border-live/50 bg-live-soft/50" : "border-line focus-within:border-gold hover:border-line-strong"}`}
    >
      <form
        onSubmit={submit}
        className="space-y-2 text-sm"
        aria-label={`${info.label}: ${homeName} vs ${awayName}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-muted">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span>{info.label}</span>
            {match.scheduledAt && <KickOffTime iso={match.scheduledAt} />}
            {venue && <span>{venue}</span>}
            {!played && <span className="font-semibold">No result</span>}
            {match.decidedBy === "WALKOVER" && (
              <span className="font-semibold">
                <abbr title="Walkover">W/O</abbr>
              </span>
            )}
            {match.status === "LIVE" && <LiveMark />}
          </span>
          <span className="flex shrink-0 gap-1">
            {!done && match.games === null && (
              <RowAction onClick={onToggleLive} disabled={saving} tone="accent">
                {match.status === "LIVE" ? "End live" : "Mark live"}
              </RowAction>
            )}
            {inOvers && draws && played && (
              <RowAction onClick={() => onSave({ decidedBy: "NO_RESULT" })} disabled={saving}>
                No result
              </RowAction>
            )}
            {onForfeit && (
              <RowAction onClick={onForfeit} disabled={saving}>
                Forfeit…
              </RowAction>
            )}
            {onClear && (done || match.games !== null) && (
              <RowAction onClick={onClear} disabled={saving} tone="danger">
                Clear…
              </RowAction>
            )}
          </span>
        </div>

        {/* A team to a line on phones, so names and fields both have room; one line otherwise. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 text-base sm:grid-cols-[minmax(0,1fr)_auto_auto_auto_minmax(0,1fr)_5.25rem] sm:gap-x-2">
          <span
            className={`flex min-w-0 items-center gap-2 sm:flex-row-reverse ${bold(homeTeamId)}`}
          >
            <Crest name={homeName} className="text-xs" />
            <span className="truncate">{homeName}</span>
          </span>
          {single ? (
            <ScoreInput label={`${homeName} score`} value={home} onChange={setHome} />
          ) : (
            <span className="font-score min-w-8 text-center text-xl font-extrabold">
              {match.homeScore}
            </span>
          )}
          <span aria-hidden className="max-sm:hidden">
            {single || done ? "–" : "vs"}
          </span>
          <span
            className={`flex min-w-0 items-center gap-2 max-sm:row-start-2 sm:order-1 ${bold(awayTeamId)}`}
          >
            <Crest name={awayName} className="text-xs" />
            <span className="truncate">{awayName}</span>
          </span>
          {single ? (
            <ScoreInput label={`${awayName} score`} value={away} onChange={setAway} />
          ) : (
            <span className="font-score min-w-8 text-center text-xl font-extrabold">
              {match.awayScore}
            </span>
          )}
          {inline && save}
        </div>

        {rule.type !== "SINGLE" && (
          <GamesInput
            rule={rule}
            games={games}
            onChange={setGames}
            names={[homeName, awayName]}
            word={sport.game}
            teams={teams}
          />
        )}

        {inOvers && (
          <OversInput value={innings} names={[homeName, awayName]} onChange={setInnings} />
        )}

        {mostBonus > 0 && (
          <fieldset>
            <legend className="text-xs text-muted">
              Bonus points
              {(bonus?.lossWithin || bonus?.winBy) && ", besides those for the score"}
            </legend>
            <div className="mt-1 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {(["home", "away"] as const).map((side) => (
                <label key={side} className="flex items-center justify-between gap-2">
                  <span className="truncate">{side === "home" ? homeName : awayName}</span>
                  <select
                    value={bonusPoints[side]}
                    onChange={(e) =>
                      setBonusPoints({ ...bonusPoints, [side]: Number(e.target.value) })
                    }
                    className={`${smallSelect} w-16`}
                  >
                    {Array.from({ length: mostBonus + 1 }, (_, n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {asksHow && (sport.extraTime || sport.shootout) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-soft">
            <label className="flex items-center gap-2">
              Decided in
              <select
                value={decidedBy}
                onChange={(e) => setDecidedBy(e.target.value as PlayedDecision)}
                className={smallSelect}
              >
                <option value="REGULAR">
                  {inOvers && draws ? "Nothing more, a tie" : "Regular time"}
                </option>
                {sport.extraTime && <option value="EXTRA_TIME">{sport.extraTime}</option>}
                {sport.shootout && <option value="PENALTIES">{sport.shootout}</option>}
              </select>
            </label>
            {decidedBy === "PENALTIES" && (
              <label className="flex items-center gap-2">
                {sport.shootout === "Super over" ? "Super over" : "Shoot-out"} winner
                <select
                  value={penaltyWinner}
                  onChange={(e) => setPenaltyWinner(e.target.value)}
                  className={smallSelect}
                >
                  <option value="">Choose…</option>
                  <option value={homeTeamId}>{homeName}</option>
                  <option value={awayTeamId}>{awayName}</option>
                </select>
              </label>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="animate-rise text-sm font-medium text-danger sm:text-right">
            {error}
          </p>
        )}
        {!inline && <div className="flex justify-end">{save}</div>}
      </form>
    </li>
  );
}

const ACTION_COLOURS = {
  plain: "text-soft hover:bg-sunken",
  accent: "text-accent hover:bg-accent-soft",
  danger: "text-danger hover:bg-danger-soft",
};

function RowAction({
  tone = "plain",
  ...props
}: {
  tone?: keyof typeof ACTION_COLOURS;
  onClick: () => void;
  disabled: boolean;
  children: string;
}) {
  return (
    <button
      type="button"
      className={`min-h-10 rounded-control px-2 font-semibold transition-colors sm:min-h-8 ${ACTION_COLOURS[tone]}`}
      {...props}
    />
  );
}

function ScoreInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      type="number"
      min={0}
      max={999}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="font-score h-11 w-14 rounded-control border border-field bg-surface text-center text-lg font-bold transition-colors hover:border-soft sm:h-10 sm:w-13"
    />
  );
}

/**
 * Scores of the legs or games. A series shows the games it needs at least, then one more as long
 * as nobody has won it.
 */
function GamesInput({
  rule,
  games,
  names: [homeName, awayName],
  word,
  teams,
  onChange,
}: {
  rule: SeveralRule;
  games: TypedGame[];
  names: [string, string];
  word: string;
  teams: { homeTeamId: string; awayTeamId: string };
  onChange: (games: TypedGame[]) => void;
}) {
  const legs = rule.type === "TWO_LEGS";
  const parsed = parseGames(games);
  const open =
    parsed !== null &&
    parsed.length === games.length &&
    (parsed.length === 0 || decideTie(rule, { games: parsed }, teams).state === "OPEN");
  const shown = legs
    ? 2
    : Math.min(rule.games, Math.max(winsNeeded(rule.games), games.length + (open ? 1 : 0)));
  const set = (i: number, side: keyof TypedGame, value: string) =>
    onChange(
      Array.from({ length: Math.max(games.length, i + 1) }, (_, at) => ({
        ...(games[at] ?? EMPTY),
        ...(at === i && { [side]: value }),
      })),
    );
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2">
      {Array.from({ length: shown }, (_, i) => {
        const title = legs ? (i === 0 ? "First leg" : "Second leg") : `${word} ${i + 1}`;
        return (
          <li key={i}>
            <span className="block text-xs text-muted">
              {title}
              {legs && ` at ${i === 0 ? awayName : homeName}`}
            </span>
            <span className="mt-1 flex items-center gap-1.5">
              <ScoreInput
                label={`${homeName}, ${title.toLowerCase()}`}
                value={games[i]?.home ?? ""}
                onChange={(v) => set(i, "home", v)}
              />
              <span aria-hidden>–</span>
              <ScoreInput
                label={`${awayName}, ${title.toLowerCase()}`}
                value={games[i]?.away ?? ""}
                onChange={(v) => set(i, "away", v)}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
