import { asDesign } from "./design-edit";
import { stageFlow, type FlowRow } from "./stage-flow";
import { groupTitle, type StageSpec } from "@/engine/design";
import { parseRankingKey } from "@/engine/design-play";
import type { BracketSide, Source, StageType } from "@/engine/types";
import { ordinal, roundName, shortMatchLabel, sourceLabel } from "./match-labels";
import type { PublicMatch, PublicStage, PublicView } from "./public-view";
import {
  isLeagueStageType,
  parseTournamentConfig,
  type TournamentConfig,
} from "./tournament-config";

/** A match with everything needed to display it. */
export interface MatchInfo {
  match: PublicMatch;
  stage: PublicStage;
  /** Short label such as "SF 1" or "WB R2 M1". */
  label: string;
  roundName: string;
}

/** Matches of one round (or one bracket round) in display order. */
export interface RoundGroup {
  key: string;
  title: string;
  matches: PublicMatch[];
}

/** What a stage of a custom format was designed as. */
export function specOf(view: PublicView, stage: { specId?: string | null }): StageSpec | null {
  return view.tournament.rules.custom?.stages.find((s) => s.id === stage.specId) ?? null;
}

/** Display title of a stage. `spec` is its design in a custom format. */
export function stageTitle(
  stage: { type: StageType; groupLabel: string | null },
  spec: StageSpec | null = null,
): string {
  if (spec) {
    if (stage.groupLabel !== null) return `${spec.name}, ${groupName(spec, stage.groupLabel)}`;
    return stage.type === "GROUP" ? `${spec.name}, between groups` : spec.name;
  }
  switch (stage.type) {
    case "GROUP":
      return `Group ${stage.groupLabel ?? ""}`.trim();
    case "ROUND_ROBIN":
      return "League";
    case "SWISS":
      return "Swiss";
    case "DOUBLE_ELIM":
      return "Bracket";
    default:
      return "Knockout";
  }
}

/** A group inside a sentence: its own name, or "group A". */
function groupName(spec: StageSpec, label: string): string {
  return groupTitle(spec, label).replace(/^Group (?=[A-Z]+$)/, "group ");
}

/** Highest round of a bracket side within a stage (null side = the whole stage). */
export function lastRound(stage: PublicStage, bracket: BracketSide | null): number {
  const rounds = stage.matches.filter((m) => m.bracket === bracket).map((m) => m.round);
  return rounds.length === 0 ? 0 : Math.max(...rounds);
}

/**
 * Name of a round. In a custom format only the last stage ends in a "Final"; the rounds of other
 * brackets are numbered, or take the stage's name when there is just one.
 */
export function roundTitle(view: PublicView, stage: PublicStage, match: PublicMatch): string {
  const last = lastRound(stage, match.bracket);
  const spec = plainBracket(view, stage);
  if (!spec) return roundName(stage.type, match, last);
  return last === 1 ? spec.name : `Round ${match.round}`;
}

function matchLabel(view: PublicView, stage: PublicStage, match: PublicMatch): string {
  const last = lastRound(stage, match.bracket);
  const spec = plainBracket(view, stage);
  if (!spec) return shortMatchLabel(stage.type, match, last);
  if (last > 1) return `${spec.name} R${match.round} M${match.position}`;
  return stage.matches.length === 1 ? spec.name : `${spec.name} ${match.position}`;
}

/** The design of a knockout that is not the last stage, whose last round is not "the final". */
function plainBracket(view: PublicView, stage: PublicStage): StageSpec | null {
  const stages = view.tournament.rules.custom?.stages ?? [];
  const spec = specOf(view, stage);
  return spec?.kind === "KNOCKOUT" && spec.id !== stages[stages.length - 1]?.id ? spec : null;
}

/** Where a place of an earlier stage in a custom format comes from, e.g. "Pools group A 1st". */
function rankLabel(view: PublicView, source: Extract<Source, { type: "groupRank" }>): string {
  const { stage, group, bestOfPlace } = parseRankingKey(source.group);
  const spec = specOf(view, { specId: stage });
  if (!spec) return sourceLabel(source, String, String);
  if (bestOfPlace !== null) {
    const wildCard = view.tournament.rules.custom?.stages.some((s) =>
      s.entries.some(
        (e) => e.from === "BEST" && e.stage === stage && e.place === bestOfPlace && e.orLower,
      ),
    );
    return wildCard
      ? `Wild card no. ${source.rank}`
      : `Best ${ordinal(bestOfPlace)} place no. ${source.rank}`;
  }
  if (group !== null) return `${spec.name} ${groupName(spec, group)} ${ordinal(source.rank)}`;
  const one = spec.kind === "KNOCKOUT" && spec.survivors === 1;
  if (one && source.rank === 1) return `${spec.name} winner`;
  if (one && source.rank === 2) return `${spec.name} runner-up`;
  return `${spec.name} ${ordinal(source.rank)}`;
}

/**
 * What the places of a league table lead to: the next stage, or a zone such as relegation.
 * Places without a meaning are left out.
 *
 * @example
 * placesOf(view, groupA); // [{ first: 1, last: 2, places: "1 to 2", text: "Knockout", ... }]
 */
export function placesOf(view: PublicView, stage: PublicStage): FlowRow[] {
  const design = asDesign(configOf(view), view.teams.length);
  const node = stageFlow(design, view.teams.length).nodes.find(
    (n) => n.id === (stage.specId ?? "s1"),
  );
  return (node?.rows ?? []).filter((r) => r.tone === "THROUGH" || r.tone === "ZONE_DOWN");
}

/** Every match by id, labelled. */
export function indexMatches(view: PublicView): Map<string, MatchInfo> {
  const index = new Map<string, MatchInfo>();
  for (const stage of view.stages) {
    for (const match of stage.matches) {
      index.set(match.id, {
        match,
        stage,
        label: matchLabel(view, stage, match),
        roundName: roundTitle(view, stage, match),
      });
    }
  }
  return index;
}

/** Team name lookup with a fallback for unknown ids. */
export function teamNamer(view: PublicView): (teamId: string | null) => string {
  const names = new Map(view.teams.map((t) => [t.id, t.name]));
  return (teamId) => (teamId === null ? "TBD" : (names.get(teamId) ?? "Unknown team"));
}

/** What to show in a participant slot: the team, or where it will come from. */
export function slotText(
  view: PublicView,
  index: Map<string, MatchInfo>,
  match: PublicMatch,
  side: "home" | "away",
): string {
  const teamId = side === "home" ? match.homeTeamId : match.awayTeamId;
  const name = teamNamer(view);
  if (teamId !== null) return name(teamId);
  if (match.status === "FINISHED") return "Bye";
  const source = side === "home" ? match.homeSource : match.awaySource;
  if (source?.type === "groupRank") return rankLabel(view, source);
  return sourceLabel(
    source,
    (id) => index.get(id)?.label ?? "an earlier match",
    (id) => name(id),
  );
}

/** Group a stage's matches by bracket side and round, in playing order. */
export function roundsOf(view: PublicView, stage: PublicStage): RoundGroup[] {
  const sides: Array<BracketSide | null> =
    stage.type === "DOUBLE_ELIM" ? ["WINNERS", "LOSERS", "GRAND_FINAL"] : [null];
  return sides
    .flatMap((side) => {
      const matches = stage.matches.filter((m) => m.bracket === side);
      const rounds = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);
      return rounds.map((round) => {
        const inRound = matches
          .filter((m) => m.round === round)
          .sort((a, b) => a.position - b.position);
        const title =
          side === "GRAND_FINAL"
            ? "Grand final"
            : roundTitle(view, stage, inRound[0] as PublicMatch);
        return { key: `${side ?? "main"}-${round}`, title, matches: inRound };
      });
    })
    .reduce<RoundGroup[]>((groups, group) => {
      // Grand final and its reset share one heading.
      const previous = groups[groups.length - 1];
      if (previous && previous.title === group.title) previous.matches.push(...group.matches);
      else groups.push(group);
      return groups;
    }, []);
}

/** True when a match was decided without being played (a bye, or a match that was not needed). */
export function isAutoDecided(match: PublicMatch): boolean {
  return match.status === "FINISHED" && match.homeScore === null;
}

/** The tournament config as far as the public view knows it, e.g. for previewing fixtures. */
export function configOf(view: PublicView): TournamentConfig {
  const { rules, format } = view.tournament;
  return parseTournamentConfig({
    format,
    legs: rules.legs,
    pointsForWin: rules.pointsForWin,
    pointsForDraw: rules.pointsForDraw,
    pointsForLoss: rules.pointsForLoss,
    tiebreakers: rules.tiebreakers,
    thirdPlaceMatch: rules.thirdPlaceMatch,
    grandFinalReset: rules.grandFinalReset,
    groups: rules.groups ?? undefined,
    advancePerGroup: rules.advancePerGroup ?? undefined,
    pointsForNarrowWin: rules.pointsForNarrowWin ?? undefined,
    pointsForNarrowLoss: rules.pointsForNarrowLoss ?? undefined,
    bonus: rules.bonus ?? undefined,
    overs: rules.overs ?? undefined,
    swissEnding: rules.swissEnding ?? undefined,
    allowDraws: rules.allowDraws,
    matchRule: rules.matchRule ?? undefined,
    swissRounds: rules.swissRounds ?? undefined,
    walkoverScore: rules.walkoverScore,
    custom: rules.custom ?? undefined,
    basedOn: view.tournament.basis ?? undefined,
  });
}

/**
 * The view with one result applied locally, shown while the save is in flight. The server's
 * response replaces it (including propagated bracket changes).
 */
export function withOptimisticResult(
  view: PublicView,
  matchId: string,
  homeScore: number,
  awayScore: number,
  /** Explicit winner, e.g. on penalties, or null for a tie; otherwise the higher score. */
  winner?: string | null,
): PublicView {
  return {
    ...view,
    stages: view.stages.map((stage) => ({
      ...stage,
      matches: stage.matches.map((m) =>
        m.id !== matchId
          ? m
          : {
              ...m,
              status: "FINISHED" as const,
              homeScore,
              awayScore,
              winnerTeamId:
                winner !== undefined
                  ? winner
                  : homeScore > awayScore
                    ? m.homeTeamId
                    : awayScore > homeScore
                      ? m.awayTeamId
                      : null,
            },
      ),
    })),
  };
}

/** Knockout stages need a winner, and so do leagues in some sports. */
export function allowsDraws(view: PublicView, stage: PublicStage): boolean {
  return isLeagueStageType(stage.type) && view.tournament.rules.allowDraws;
}
