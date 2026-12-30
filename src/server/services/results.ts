import type { Prisma } from "@prisma/client";
import {
  adjustmentsBody,
  clearResultBody,
  forfeitBody,
  matchDetailsSchema,
  resultBody,
  withdrawnBody,
  type AdjustmentsBody,
  type ClearResultBody,
  type DecidedBy,
  type ForfeitBody,
  type ResultBody,
  type WithdrawnBody,
} from "@/lib/api-schemas";
import { effectsOf, type ChangeDetail, type ChangeKind, type Effects } from "@/lib/changes";
import { resolveGroupRankings } from "@/engine/group-knockout";
import { settleDesign } from "@/engine/design-play";
import { walkoverScoreFor } from "@/engine/design";
import { hasResult, isBye } from "@/engine/match";
import { inningsProblem } from "@/engine/net-run-rate";
import { propagate } from "@/engine/propagation";
import { decideTie, type TieRule } from "@/engine/tie";
import type { Game, Match, MatchDetails, MatchId, Stage } from "@/engine/types";
import { decideResult, marginOf } from "@/lib/result-rules";
import {
  isLeagueStageType,
  standingsConfigOf,
  type TournamentConfig,
  type TournamentStatus,
} from "@/lib/tournament-config";
import { changeTournament, type Admin, type Db, type Tx } from "../db";
import { ServiceError } from "../errors";
import { eventHub } from "../events";
import { assertStatus } from "../lifecycle";
import { nextSwissRound } from "./swiss-rounds";
import { standingsOf, tieRuleOf } from "./tables";
import {
  loadAggregate,
  toMatchCreateData,
  toMatchResultData,
  type StoredMatch,
  type StoredStage,
  type StoredTeam,
  type TournamentAggregate,
} from "../repositories/tournament-repository";

export type ResultInput = ResultBody;

export interface InvalidatedMatch {
  id: MatchId;
  round: number;
  homeTeamId: string | null;
  awayTeamId: string | null;
}

export interface ResultOutcome {
  /** Every match whose row changed, including the one that was scored. */
  changedMatchIds: MatchId[];
  /** Downstream matches whose results were reset by this edit. */
  resetMatchIds: MatchId[];
  /** Teams that moved or play other matches because of it. */
  effects: Effects;
  status: TournamentStatus;
}

const RESULT_STATES: readonly TournamentStatus[] = ["IN_PROGRESS", "COMPLETED"];

/** The new state of one match, computed once the match and its stage are loaded. */
interface Outcome {
  status: "FINISHED" | "SCHEDULED" | "LIVE";
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  decidedBy: DecidedBy | null;
  games: Game[] | null;
  details?: MatchDetails | null;
}

const UNPLAYED: Outcome = {
  status: "SCHEDULED",
  homeScore: null,
  awayScore: null,
  winnerTeamId: null,
  decidedBy: null,
  games: null,
  details: null,
};

interface ApplyOptions {
  expectedVersion?: number;
  confirmReset?: boolean;
  decide: (
    match: StoredMatch,
    stage: StoredStage,
    config: TournamentConfig,
    teams: readonly StoredTeam[],
  ) => Outcome;
}

/**
 * Record a new result or edit an existing one.
 *
 * Runs in one transaction: validate, apply the score, re-resolve every bracket slot with
 * `propagate` (group rankings included), then persist each changed match and bump its version.
 * After the commit, live viewers are notified with a `match_updated` event.
 *
 * Edits that change the participants of matches that already have results follow the
 * tournament's edit policy. BLOCK_EDIT refuses them (EDIT_BLOCKED). RESET_DOWNSTREAM refuses
 * with CONFIRMATION_REQUIRED (listing the affected matches) unless `confirmReset` is set, in
 * which case those results are cleared. The tournament becomes COMPLETED when every match is
 * finished, and returns to IN_PROGRESS if an edit re-opens matches. In a Swiss event, completing
 * a round pairs the next one in the same transaction.
 *
 * A match over several legs or games takes `games` instead of a score. Until they decide it, the
 * match is LIVE and nobody advances.
 */
export async function recordResult(
  db: Db,
  admin: string | Admin,
  matchId: MatchId,
  input: ResultInput,
): Promise<ResultOutcome> {
  const parsed = resultBody.safeParse(input);
  if (!parsed.success)
    throw new ServiceError("VALIDATION", "Invalid score", parsed.error.flatten());
  const { games, decidedBy, winnerTeamId, confirmReset, expectedVersion } = parsed.data;
  const { homeScore = 0, awayScore = 0, innings } = parsed.data;

  return applyResult(db, admin, matchId, {
    expectedVersion,
    confirmReset,
    decide: (match, stage, config) => {
      const rule = tieRuleOf(match, stage, config);
      const details = detailsOf(parsed.data, stage, config, rule.type === "SINGLE");
      if (rule.type !== "SINGLE") {
        if (!games) throw new ServiceError("VALIDATION", "Enter the score of each leg or game");
        return {
          ...decideGames(rule, games, decidedBy === "EXTRA_TIME", winnerTeamId, match),
          details,
        };
      }
      if (games) throw new ServiceError("VALIDATION", "This match is decided by a single score");
      const decision = decideResult(
        { homeScore, awayScore, decidedBy, winnerTeamId, target: innings?.target },
        match,
        isLeagueStageType(stage.type) && config.allowDraws !== false,
        config.overs !== undefined,
      );
      if (!decision.ok) throw new ServiceError("VALIDATION", decision.message);
      return {
        status: "FINISHED",
        homeScore,
        awayScore,
        winnerTeamId: decision.winnerTeamId,
        decidedBy: decision.decidedBy,
        games: null,
        details,
      };
    },
  });
}

/** Overs and bonus points of a result, once they are known to fit the tournament's rules. */
function detailsOf(
  { innings, bonus, decidedBy, homeScore = 0, awayScore = 0 }: ResultBody,
  stage: StoredStage,
  config: TournamentConfig,
  single: boolean,
): MatchDetails | null {
  const refuse = (message: string) => new ServiceError("VALIDATION", message);
  const table = isLeagueStageType(stage.type);
  if (bonus && (bonus.home > 0 || bonus.away > 0)) {
    const most = config.bonus?.manual ?? 0;
    if (!table) throw refuse("Bonus points only count in a league table");
    if (decidedBy === "NO_RESULT") throw refuse("A match without a result has no bonus points");
    if (bonus.home > most || bonus.away > most)
      throw refuse(
        most === 0
          ? "This tournament has no bonus points to award"
          : `A team can get at most ${most} bonus points in a match`,
      );
  }
  if (innings) {
    if (config.overs === undefined || !single) throw refuse("This match is not played in overs");
    if (decidedBy === "NO_RESULT") throw refuse("A match without a result has no overs");
    if (innings.quota > config.overs * 6)
      throw refuse(`A side bats for at most ${config.overs} overs`);
    if (innings.target && innings.target.balls > innings.quota)
      throw refuse("The revised overs cannot be more than the overs of the match");
    const margin = marginOf({ homeScore, awayScore, target: innings.target });
    const problem = inningsProblem(innings, { home: homeScore, away: awayScore }, margin);
    if (problem) throw refuse(problem);
  } else if (config.overs !== undefined && single && table && decidedBy !== "NO_RESULT") {
    throw refuse("Enter the overs each side batted. The net run rate needs them");
  }
  return innings || bonus ? matchDetailsSchema.parse({ innings, bonus }) : null;
}

/**
 * Record a forfeit: `teamId` gives up the match and the opponent wins by walkover with the
 * tournament's walkover score (3-0 by default). It is stored as an ordinary result marked
 * `WALKOVER`, so standings and brackets treat it exactly like a played match, and edits follow
 * the same edit policy.
 */
export async function forfeitMatch(
  db: Db,
  admin: string | Admin,
  matchId: MatchId,
  input: ForfeitBody,
): Promise<ResultOutcome> {
  const parsed = forfeitBody.safeParse(input);
  if (!parsed.success)
    throw new ServiceError("VALIDATION", "Invalid forfeit", parsed.error.flatten());
  const { teamId, confirmReset, expectedVersion } = parsed.data;

  return applyResult(db, admin, matchId, {
    expectedVersion,
    confirmReset,
    decide: (match, stage, config) => {
      if (teamId !== match.homeTeamId && teamId !== match.awayTeamId) {
        throw new ServiceError("VALIDATION", "That team is not playing in this match");
      }
      return walkover(match, stage, config, teamId);
    },
  });
}

/** The result when `teamId` does not play: its opponent wins with the walkover score. */
function walkover(
  match: Match,
  stage: StoredStage,
  config: TournamentConfig,
  teamId: string,
): Outcome {
  const { winner, loser } = walkoverScoreFor(tieRuleOf(match, stage, config), config.walkoverScore);
  const homeForfeits = teamId === match.homeTeamId;
  return {
    status: "FINISHED",
    homeScore: homeForfeits ? loser : winner,
    awayScore: homeForfeits ? winner : loser,
    winnerTeamId: homeForfeits ? match.awayTeamId : match.homeTeamId,
    decidedBy: "WALKOVER",
    games: null,
    details: null,
  };
}

/**
 * Take a team out of a tournament, or let it back in.
 *
 * All its open matches become walkovers, and so does every match it would get later: the next
 * round of a bracket, or a Swiss round still to be paired. Results it already has stay, unless
 * `voidResults` strikes them out of the league tables: then no table counts any of its matches,
 * and it comes last. Brackets and Swiss tables always keep their results.
 *
 * Letting it back in affects matches from then on. With `reopen`, the walkovers its absence made
 * are taken back as well, so those matches can be played.
 */
export async function setWithdrawn(
  db: Db,
  admin: string | Admin,
  teamId: string,
  input: WithdrawnBody,
): Promise<ResultOutcome> {
  const { withdrawn, reopen, confirmReset, voidResults } = withdrawnBody.parse(input);
  const voided = withdrawn && voidResults === true;
  return changeTeam(db, admin, teamId, {
    confirmReset,
    data: { withdrawn, voided },
    change: ({ teams, stages }) => {
      if (voided && !stages.some((s) => s.type === "GROUP" || s.type === "ROUND_ROBIN"))
        throw new ServiceError(
          "INVALID_STATE",
          "There is no league table to leave the team out of",
        );
      const othersGone = new Set(
        teams.filter((t) => t.withdrawn && t.id !== teamId).map((t) => t.id),
      );
      const given = stages
        .flatMap((s) => s.matches)
        .filter((m) => {
          const pair = [m.homeTeamId, m.awayTeamId];
          return (
            m.details?.withdrawal &&
            pair.includes(teamId) &&
            !pair.some((id) => othersGone.has(id ?? ""))
          );
        });
      return {
        kind: withdrawn ? "WITHDRAWN" : "REINSTATED",
        detail: withdrawn ? { voided } : {},
        results: new Map(!withdrawn && reopen ? given.map((m) => [m.id, UNPLAYED]) : []),
      };
    },
  });
}

/**
 * Set every point adjustment of a team: deductions for breaking a rule, or points to start with.
 * They count in the league table they name, and everybody can read the reason.
 */
export async function setAdjustments(
  db: Db,
  admin: string | Admin,
  teamId: string,
  input: AdjustmentsBody,
): Promise<ResultOutcome> {
  const { adjustments, confirmReset } = adjustmentsBody.parse(input);
  return changeTeam(db, admin, teamId, {
    confirmReset,
    data: { adjustments },
    change: ({ tournament: { config }, stages }) => {
      const tables: Array<string | null> = config.custom
        ? config.custom.stages
            .filter((s) => s.kind === "LEAGUE" || s.kind === "SWISS")
            .map((s) => s.id)
        : stages.some((s) => isLeagueStageType(s.type))
          ? [null]
          : [];
      if (!adjustments.every((a) => tables.includes(a.stage)))
        throw new ServiceError("VALIDATION", "Choose a league table for the points");
      const points = adjustments.reduce((sum, a) => sum + a.points, 0);
      const reason = adjustments.map((a) => a.reason).join("; ");
      return { kind: "POINTS", detail: { points, reason }, results: new Map() };
    },
  });
}

/** Change a team after the start, and everything that follows from it, in one transaction. */
async function changeTeam(
  db: Db,
  admin: string | Admin,
  teamId: string,
  options: {
    confirmReset?: boolean;
    data: Partial<Pick<StoredTeam, "withdrawn" | "voided" | "adjustments">>;
    change: (aggregate: TournamentAggregate) => {
      kind: ChangeKind;
      detail: Partial<ChangeDetail>;
      results: ReadonlyMap<MatchId, Outcome>;
    };
  },
): Promise<ResultOutcome> {
  const { slug, outcome } = await changeTournament(db, admin, async (tx, tournamentId) => {
    const aggregate = await loadAggregate(tx, tournamentId);
    assertStatus(
      aggregate.tournament.status,
      RESULT_STATES,
      "This can be done once the tournament has started",
    );
    if (!aggregate.teams.some((t) => t.id === teamId))
      throw new ServiceError("NOT_FOUND", "Team not found");
    const { kind, detail, results } = options.change(aggregate);
    const { adjustments, ...flags } = options.data;
    await tx.team.update({
      where: { id: teamId },
      data: {
        ...flags,
        ...(adjustments && { adjustments: adjustments as unknown as Prisma.InputJsonArray }),
      },
    });
    const teams = aggregate.teams.map((t) => (t.id === teamId ? { ...t, ...options.data } : t));
    const outcome = await saveResults(tx, aggregate, {
      teams,
      results,
      confirmReset: options.confirmReset === true,
    });
    await recordChange(tx, admin, aggregate, outcome, { kind, teamId, detail });
    return { slug: aggregate.tournament.slug, outcome };
  });
  eventHub.publish(slug, { type: "tournament_updated" });
  return outcome;
}

/** Keep what was changed and what it led to. */
async function recordChange(
  tx: Tx,
  admin: string | Admin,
  { tournament }: TournamentAggregate,
  { effects, resetMatchIds }: ResultOutcome,
  change: {
    kind: ChangeKind;
    matchId?: MatchId;
    teamId?: string;
    detail: Partial<ChangeDetail>;
  },
): Promise<void> {
  const detail: ChangeDetail = {
    ...change.detail,
    resets: resetMatchIds.length,
    effects: change.kind === "RESULT" ? null : effects,
  };
  await tx.change.create({
    data: {
      tournamentId: tournament.id,
      kind: change.kind,
      matchId: change.matchId,
      teamId: change.teamId,
      by: typeof admin === "string" ? null : admin.helper?.name,
      detail: detail as Prisma.InputJsonObject,
    },
  });
}

/**
 * Remove a result entered by mistake (walkovers too), so the match is open again. Teams that
 * advanced because of it leave the next round; later results follow the edit policy. A Swiss
 * round that was already paired stays as it is.
 */
export async function clearResult(
  db: Db,
  admin: string | Admin,
  matchId: MatchId,
  input: ClearResultBody,
): Promise<ResultOutcome> {
  return applyResult(db, admin, matchId, {
    ...clearResultBody.parse(input),
    decide: (match, _stage, _config, teams) => {
      const absent = teams.find(
        (t) => t.withdrawn && (t.id === match.homeTeamId || t.id === match.awayTeamId),
      );
      if (absent) {
        throw new ServiceError(
          "INVALID_STATE",
          `${absent.name} has withdrawn. Let the team back in before clearing this result`,
        );
      }
      if (match.homeScore === null && match.games === null) {
        throw new ServiceError("INVALID_STATE", "This match has no result to clear");
      }
      return UNPLAYED;
    },
  });
}

function decideGames(
  rule: Exclude<TieRule, { type: "SINGLE" }>,
  games: Game[],
  extraTime: boolean,
  penaltiesWinnerId: string | undefined,
  match: StoredMatch,
): Outcome {
  // `assertScorable` has made sure both teams are known.
  const teams = { homeTeamId: match.homeTeamId as string, awayTeamId: match.awayTeamId as string };
  const outcome = decideTie(rule, { games, extraTime, penaltiesWinnerId }, teams);
  if (outcome.state === "INVALID") throw new ServiceError("VALIDATION", outcome.message);
  if (outcome.state === "OPEN") {
    return {
      status: "LIVE",
      homeScore: null,
      awayScore: null,
      winnerTeamId: null,
      decidedBy: null,
      games,
    };
  }
  const { homeScore, awayScore, winnerTeamId, decidedBy } = outcome;
  return { status: "FINISHED", homeScore, awayScore, winnerTeamId, decidedBy, games };
}

async function applyResult(
  db: Db,
  admin: string | Admin,
  matchId: MatchId,
  options: ApplyOptions,
): Promise<ResultOutcome> {
  const { slug, outcome } = await changeTournament(db, admin, async (tx, tournamentId) => {
    const aggregate = await loadAggregate(tx, tournamentId);
    const { tournament } = aggregate;
    assertStatus(
      tournament.status,
      RESULT_STATES,
      "Results can only be entered once the tournament has started",
    );

    const stage = aggregate.stages.find((s) => s.matches.some((m) => m.id === matchId));
    const match = stage?.matches.find((m) => m.id === matchId);
    if (!stage || !match) throw new ServiceError("NOT_FOUND", "Match not found");
    assertCurrentVersion(match, options.expectedVersion);
    assertScorable(match);

    const result = options.decide(match, stage, tournament.config, aggregate.teams);
    const outcome = await saveResults(tx, aggregate, {
      teams: aggregate.teams,
      results: new Map([[matchId, result]]),
      confirmReset: options.confirmReset === true,
    });
    if (outcome.changedMatchIds.length > 0) {
      const cleared = result.homeScore === null && !result.games;
      await recordChange(tx, admin, aggregate, outcome, {
        kind: cleared ? "CLEARED" : hasResult(match) ? "CORRECTION" : "RESULT",
        matchId,
        detail: {
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          before: hasResult(match) ? scoreOf(match) : null,
          after: result.homeScore === null ? null : scoreOf(result),
        },
      });
    }
    return { slug: tournament.slug, outcome };
  });
  eventHub.publish(slug, { type: "match_updated", matchIds: outcome.changedMatchIds });
  return outcome;
}

function scoreOf({ homeScore, awayScore, winnerTeamId, decidedBy }: Outcome | StoredMatch) {
  return { homeScore, awayScore, winnerTeamId, decidedBy };
}

/**
 * Work out what new results or changed teams mean for every match, and store all that changed.
 * `loaded` is the tournament as it was.
 */
async function saveResults(
  tx: Tx,
  loaded: TournamentAggregate,
  change: {
    teams: StoredTeam[];
    results: ReadonlyMap<MatchId, Outcome>;
    confirmReset: boolean;
  },
): Promise<ResultOutcome> {
  const aggregate = { ...loaded, teams: change.teams };
  const { tournament } = aggregate;
  const before = aggregate.stages.flatMap((s) => s.matches);
  const previous = new Map(before.map((m) => [m.id, m]));
  let settled = settle(
    aggregate,
    before.map((m) => ({ ...m, ...change.results.get(m.id) })),
  );
  const invalidated = new Set(settled.invalidated);
  // A walkover can create the withdrawn team's next match, so go on until there is none.
  for (;;) {
    const walkovers = walkoversOf(aggregate, settled.after);
    if (walkovers.size === 0) break;
    settled = settle(
      aggregate,
      settled.after.map((m) => ({ ...m, ...walkovers.get(m.id) })),
    );
    settled.invalidated.forEach((id) => invalidated.add(id));
  }
  const { after, complete } = settled;
  const lost = [...invalidated].filter((id) => previous.has(id));
  const effects = effectsOf(
    snapshot(loaded, tournament.status),
    snapshot(withMatches(aggregate, after), complete ? "COMPLETED" : "IN_PROGRESS"),
  );
  if (lost.length > 0) enforceEditPolicy(aggregate, lost, effects, change.confirmReset);

  const kept = new Set(after.map((m) => m.id));
  const removed = before.filter((m) => !kept.has(m.id)).map((m) => m.id);
  if (removed.length > 0) await tx.match.deleteMany({ where: { id: { in: removed } } });
  const added = after.filter((m) => !previous.has(m.id));
  const changed = (after as StoredMatch[]).filter((m) => {
    const old = previous.get(m.id);
    return old !== undefined && resultChanged(old, m);
  });
  for (const m of changed) {
    // The version condition catches a concurrent write that landed after we loaded the match.
    const { count } = await tx.match.updateMany({
      where: { id: m.id, version: (previous.get(m.id) as StoredMatch).version },
      data: { ...toMatchResultData(m), version: { increment: 1 } },
    });
    if (count === 0) throw versionConflict(m.id);
  }
  if (added.length > 0) await tx.match.createMany({ data: added.map(toMatchCreateData) });
  return {
    changedMatchIds: [...changed, ...added].map((m) => m.id),
    resetMatchIds: lost,
    effects,
    status: await updateCompletion(tx, tournament.id, tournament.status, complete),
  };
}

function withMatches(
  aggregate: TournamentAggregate,
  matches: readonly Match[],
): TournamentAggregate {
  return {
    ...aggregate,
    stages: aggregate.stages.map((s) => ({
      ...s,
      matches: matches.filter((m) => m.stageId === s.id) as StoredMatch[],
    })),
  };
}

function snapshot(aggregate: TournamentAggregate, status: TournamentStatus) {
  return {
    status,
    stages: aggregate.stages.map((s) => ({ ...s, standings: standingsOf(s, aggregate) })),
  };
}

/** Walkovers for every match that could be played now but has a withdrawn team in it. */
function walkoversOf(
  { teams, stages, tournament }: TournamentAggregate,
  matches: readonly Match[],
): Map<MatchId, Outcome> {
  const gone = new Set(teams.filter((t) => t.withdrawn).map((t) => t.id));
  const walkovers = new Map<MatchId, Outcome>();
  if (gone.size === 0) return walkovers;
  const stageOf = new Map(stages.map((s) => [s.id, s]));
  for (const m of matches) {
    const stage = stageOf.get(m.stageId);
    if (!stage || (m.status !== "SCHEDULED" && m.status !== "LIVE")) continue;
    // With both teams gone the away team loses: somebody has to take the place in a bracket.
    const loser = [m.awayTeamId, m.homeTeamId].find((id) => id !== null && gone.has(id));
    if (loser)
      walkovers.set(m.id, {
        ...walkover(m, stage, tournament.config, loser),
        details: { withdrawal: true },
      });
  }
  return walkovers;
}

interface Settlement {
  /** Every match that exists afterwards. */
  after: Match[];
  invalidated: MatchId[];
  complete: boolean;
}

/** Work out what a new set of results means for every other match. */
export function settle(aggregate: TournamentAggregate, withScore: Match[]): Settlement {
  const { tournament, teams, stages } = aggregate;
  const { custom } = tournament.config;
  if (custom) {
    const context = { design: custom, teams, standings: standingsConfigOf(tournament.config) };
    const { matches, invalidated, complete } = settleDesign(
      context,
      stages.map((s) => ({
        ...s,
        specId: s.specId ?? "",
        matches: withScore.filter((m) => m.stageId === s.id),
      })),
    );
    return { after: matches, invalidated, complete };
  }
  const { matches, invalidated } = propagate(withScore, {
    groupRankings: groupRankings(aggregate, withScore),
  });
  const { added, removed } = nextSwissRound(aggregate, matches);
  const after = [...matches.filter((m) => !removed.includes(m)), ...added];
  const lost = removed.filter((m) => hasResult(m) || m.status === "LIVE");
  return {
    after,
    invalidated: [...invalidated, ...lost.map((m) => m.id)],
    complete: after.every((m) => m.status === "FINISHED"),
  };
}

/**
 * Same as `recordResult`, but only for a match that already has a result. Kept separate so
 * callers can state their intent; the edit policy is applied either way.
 */
export async function editResult(
  db: Db,
  tournamentId: string,
  matchId: MatchId,
  input: ResultInput,
): Promise<ResultOutcome> {
  const match = await db.match.findFirst({ where: { id: matchId, stage: { tournamentId } } });
  if (!match) throw new ServiceError("NOT_FOUND", "Match not found");
  if (match.homeScore === null || match.awayScore === null) {
    throw new ServiceError("INVALID_STATE", "This match has no result to edit yet");
  }
  return recordResult(db, tournamentId, matchId, input);
}

function assertCurrentVersion(match: StoredMatch, expectedVersion: number | undefined): void {
  if (expectedVersion !== undefined && expectedVersion !== match.version) {
    throw versionConflict(match.id, match.version);
  }
}

function versionConflict(matchId: MatchId, currentVersion?: number): ServiceError {
  return new ServiceError(
    "VERSION_CONFLICT",
    "This match was changed by someone else. Reload to see the latest result.",
    { matchId, currentVersion },
  );
}

function assertScorable(match: Match): void {
  if (isBye(match))
    throw new ServiceError("INVALID_STATE", "This match is a bye and has no result");
  if (match.homeTeamId === null || match.awayTeamId === null) {
    throw new ServiceError(
      "INVALID_STATE",
      "Both participants must be known before entering a result",
    );
  }
}

function groupRankings(aggregate: TournamentAggregate, matches: readonly Match[]) {
  const byStage = new Map<string, Match[]>();
  for (const m of matches) byStage.set(m.stageId, [...(byStage.get(m.stageId) ?? []), m]);
  const groupStages: Stage[] = aggregate.stages
    .filter((s) => s.type === "GROUP")
    .map((s) => ({ ...s, matches: byStage.get(s.id) ?? [] }));
  return resolveGroupRankings(
    groupStages,
    aggregate.teams,
    standingsConfigOf(aggregate.tournament.config),
  );
}

function enforceEditPolicy(
  aggregate: TournamentAggregate,
  invalidated: MatchId[],
  effects: Effects,
  confirmed: boolean,
): void {
  const before = new Map(aggregate.stages.flatMap((s) => s.matches).map((m) => [m.id, m]));
  const details: { invalidated: InvalidatedMatch[]; effects: Effects } = {
    effects,
    invalidated: invalidated.map((id) => {
      const m = before.get(id) as Match;
      return { id, round: m.round, homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId };
    }),
  };
  if (aggregate.tournament.config.editPolicy === "BLOCK_EDIT") {
    throw new ServiceError(
      "EDIT_BLOCKED",
      "This edit would change matches that already have results",
      details,
    );
  }
  if (!confirmed) {
    throw new ServiceError(
      "CONFIRMATION_REQUIRED",
      `This edit resets later results (${invalidated.length}). Confirm to continue.`,
      details,
    );
  }
}

function resultChanged(before: StoredMatch, after: StoredMatch): boolean {
  return (
    before.decidedBy !== (after.homeScore === null ? null : after.decidedBy) ||
    before.status !== after.status ||
    before.homeTeamId !== after.homeTeamId ||
    before.awayTeamId !== after.awayTeamId ||
    before.homeScore !== after.homeScore ||
    before.awayScore !== after.awayScore ||
    before.winnerTeamId !== after.winnerTeamId ||
    JSON.stringify(before.games) !== JSON.stringify(after.games ?? null) ||
    JSON.stringify(before.details) !==
      JSON.stringify(after.homeScore === null ? null : (after.details ?? null))
  );
}

async function updateCompletion(
  tx: Tx,
  tournamentId: string,
  current: TournamentStatus,
  complete: boolean,
): Promise<TournamentStatus> {
  const next: TournamentStatus = complete ? "COMPLETED" : "IN_PROGRESS";
  if (next !== current)
    await tx.tournament.update({ where: { id: tournamentId }, data: { status: next } });
  return next;
}
