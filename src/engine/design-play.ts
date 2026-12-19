import type { Design, Entry, StageSpec } from "./design";
import { buildDoubleElimination } from "./double-elimination";
import { drawBracket, drawGroups, matchUp } from "./draw";
import { groupLabel } from "./group-knockout";
import { createMatch, hasResult, loserOf } from "./match";
import { propagate } from "./propagation";
import { generateRoundRobin } from "./round-robin";
import { firstRoundPairs, orderBySeed } from "./seeding";
import { buildSingleElimination } from "./single-elimination";
import { tallyStandings, type Tally } from "./standings";
import { pairSwissRound, swissStandings } from "./swiss";
import { rankTeams } from "./tiebreakers";
import type {
  Match,
  MatchId,
  Source,
  StageId,
  StageType,
  StandingRow,
  StandingsConfig,
  Team,
  TeamId,
} from "./types";

/** A team with what the draw needs to know. */
export interface DesignTeam extends Team {
  region?: string | null;
}

/** One group, table or bracket of a design while it is played. */
export interface PlayedStage {
  id: StageId;
  order: number;
  type: StageType;
  groupLabel: string | null;
  /** Id of the `StageSpec` it belongs to. */
  specId: string;
  matches: Match[];
}

export interface PlayContext {
  design: Design;
  teams: readonly DesignTeam[];
  standings: StandingsConfig;
}

export interface Settled {
  /** Every match that exists afterwards, with participants resolved. */
  matches: Match[];
  /** Matches that are new: Swiss rounds just paired. */
  added: MatchId[];
  /** Swiss matches that no longer apply because other teams reached the stage. */
  removed: MatchId[];
  /** Matches whose result was lost because their participants changed. */
  invalidated: MatchId[];
  complete: boolean;
}

/** Final order of every finished table or bracket, by ranking key. */
type Rankings = Record<string, TeamId[]>;

/** Source key of a ranking: `s1:A` for a group, `s1` for a stage without groups. */
function rankingKey(stage: string, group: string | null): string {
  return group === null ? stage : `${stage}:${group}`;
}

/** Key of the best teams in one place, in the order arranged for the stage they go to. */
function bestKey(entry: Extract<Entry, { from: "BEST" }>, consumer: StageSpec): string {
  return `${entry.stage}:#${entry.place}>${consumer.id}`;
}

/**
 * Read a ranking key back, for labels and scheduling.
 *
 * @example
 * parseRankingKey("s1:A");     // { stage: "s1", group: "A", bestOfPlace: null }
 * parseRankingKey("s1:#3>s2"); // { stage: "s1", group: null, bestOfPlace: 3 }
 */
export function parseRankingKey(key: string): {
  stage: string;
  group: string | null;
  bestOfPlace: number | null;
} {
  const [stage = "", rest = null] = key.split(":");
  const best = rest === null ? null : /^#(\d+)>/.exec(rest);
  return { stage, group: best ? null : rest, bestOfPlace: best ? Number(best[1]) : null };
}

/**
 * Generate every stage of a design for its teams. Slots that depend on earlier stages are filled
 * by `settleDesign` as results come in, which also pairs Swiss rounds. Throws when a draw is
 * impossible; run `checkDesign` first.
 *
 * @example
 * planDesign(context, "t1-").map((s) => s.type); // ["GROUP", "GROUP", "SINGLE_ELIM"]
 */
export function planDesign(context: PlayContext, prefix: string): PlayedStage[] {
  const { design } = context;
  const bySeed = orderBySeed(context.teams);
  const stages: PlayedStage[] = [];
  const add = (
    spec: StageSpec,
    type: StageType,
    group: string | null,
    matches: (stageId: string) => Match[],
  ) => {
    const id = `${prefix}${spec.id}${group === null ? "" : `-${group}`}`;
    const order = stages.length + 1;
    stages.push({ id, order, type, groupLabel: group, specId: spec.id, matches: matches(id) });
  };

  design.stages.forEach((spec, index) => {
    // Each stage has its own random numbers, so editing one never changes another's draw.
    const seed = design.drawSeed + index * 104_729;
    const entrants = entrantSources(spec, design, bySeed);
    switch (spec.kind) {
      case "LEAGUE":
        drawLeague(spec, entrants, bySeed, seed).forEach((members, g) => {
          const single = spec.groups === 1;
          add(spec, single ? "ROUND_ROBIN" : "GROUP", single ? null : groupLabel(g), (id) =>
            leagueMatches(members, spec.legs, id),
          );
        });
        break;
      case "SWISS":
        add(spec, "SWISS", null, () => []);
        break;
      case "KNOCKOUT":
        add(spec, "SINGLE_ELIM", null, (id) =>
          buildSingleElimination(drawnEntrants(spec, entrants, bySeed, seed), {
            idPrefix: `${id}-`,
            stageId: id,
            thirdPlaceMatch: spec.thirdPlaceMatch,
            survivors: spec.survivors,
          }),
        );
        break;
      case "DOUBLE_ELIM":
        add(spec, "DOUBLE_ELIM", null, (id) =>
          buildDoubleElimination(drawnEntrants(spec, entrants, bySeed, seed), {
            idPrefix: `${id}-`,
            stageId: id,
            grandFinalReset: spec.grandFinalReset,
          }),
        );
    }
  });

  const { matches } = settleDesign(context, stages);
  return stages.map((s) => ({ ...s, matches: matches.filter((m) => m.stageId === s.id) }));
}

/**
 * Bring every stage up to date with the results: fill slots from finished stages, pair the next
 * Swiss round, and undo what no longer holds after an edit. Stages are settled in playing order,
 * so a change runs through the whole design in one call. Pure and idempotent.
 *
 * @example
 * settleDesign(context, stagesWithNewResult).matches; // the semi-finals now have their teams
 */
export function settleDesign(context: PlayContext, stages: readonly PlayedStage[]): Settled {
  const settled: Settled = {
    matches: [],
    added: [],
    removed: [],
    invalidated: [],
    complete: true,
  };
  const rankings: Rankings = {};
  let played: PlayedStage[] = [...stages];

  for (const spec of context.design.stages) {
    arrangeBest(spec, context, played, rankings);
    for (const part of stages.filter((s) => s.specId === spec.id)) {
      const matches =
        spec.kind === "SWISS"
          ? settleSwiss(spec, part, context, rankings, settled)
          : settleSlots(part, rankings, settled);
      const after = { ...part, matches };
      played = played.map((s) => (s.id === part.id ? after : s));
      settled.matches.push(...matches);
      if (isFinished(spec, matches)) {
        rankings[rankingKey(spec.id, part.groupLabel)] = stageRanking(
          spec,
          after,
          context,
          played,
          rankings,
        );
      } else {
        settled.complete = false;
      }
    }
  }
  return settled;
}

function settleSlots(stage: PlayedStage, rankings: Rankings, settled: Settled): Match[] {
  const { matches, invalidated } = propagate(stage.matches, { groupRankings: rankings });
  settled.invalidated.push(...invalidated);
  return matches;
}

/** Pair the next round when one is due. If other teams reach the stage it starts again. */
function settleSwiss(
  spec: StageSpec,
  stage: PlayedStage,
  context: PlayContext,
  rankings: Rankings,
  settled: Settled,
): Match[] {
  const entrants = resolvedEntrants(spec, context, rankings);
  const paired = new Set(stage.matches.flatMap(participants));
  const sameTeams =
    entrants !== null && entrants.length === paired.size && entrants.every((t) => paired.has(t));

  let matches = stage.matches;
  if (matches.length > 0 && !sameTeams) {
    settled.removed.push(...matches.map((m) => m.id));
    settled.invalidated.push(
      ...matches.filter((m) => hasResult(m) || m.status === "LIVE").map((m) => m.id),
    );
    matches = [];
  }
  const latest = Math.max(0, ...matches.map((m) => m.round));
  const roundDone = matches.every((m) => m.status === "FINISHED");
  if (entrants === null || !roundDone || latest >= spec.rounds) return matches;

  const teams = new Map(context.teams.map((t) => [t.id, t]));
  const next = pairSwissRound(
    entrants.map((id, i) => ({ ...(teams.get(id) as Team), seed: i + 1 })),
    matches,
    context.standings,
    { round: latest + 1, stageId: stage.id, idPrefix: `${stage.id}-` },
  ).matches;
  settled.added.push(...next.map((m) => m.id));
  return [...matches, ...next];
}

function isFinished(spec: StageSpec, matches: readonly Match[]): boolean {
  if (matches.length === 0 || !matches.every((m) => m.status === "FINISHED")) return false;
  return spec.kind !== "SWISS" || Math.max(...matches.map((m) => m.round)) >= spec.rounds;
}

/**
 * A stage's table, with earlier results counted if the design says so. Null for brackets. Empty
 * until the stage's teams are known.
 */
export function stageTable(
  spec: StageSpec,
  stage: PlayedStage,
  context: PlayContext,
  stages: readonly PlayedStage[],
): Array<StandingRow & { buchholz?: number }> | null {
  if (spec.kind === "KNOCKOUT" || spec.kind === "DOUBLE_ELIM") return null;
  const present = new Set(stage.matches.flatMap(participants));
  const members = orderBySeed(context.teams).filter((t) => present.has(t.id));
  if (spec.kind === "SWISS") return swissStandings(members, stage.matches, context.standings);

  const matches = [...earlierMatches(spec, context.design, stages), ...stage.matches];
  // With ALL, results against teams that went elsewhere still count, so everyone is tallied.
  const tallied = spec.carryOver === "ALL" ? context.teams : members;
  const tallies = tallyStandings(tallied, matches, context.standings);
  return rankTeams(members, tallies, matches, context.standings).map((id, i) => ({
    ...(tallies.get(id) as Tally),
    rank: i + 1,
  }));
}

/** Carried-over matches: those of the leagues a stage draws from, and what they carried in turn. */
function earlierMatches(spec: StageSpec, design: Design, stages: readonly PlayedStage[]): Match[] {
  if (spec.carryOver === "NONE") return [];
  const origins = new Set(spec.entries.flatMap((e) => (e.from === "SEEDS" ? [] : [e.stage])));
  return design.stages
    .filter((s) => s.kind === "LEAGUE" && origins.has(s.id))
    .flatMap((s) => [
      ...earlierMatches(s, design, stages),
      ...stages.filter((p) => p.specId === s.id).flatMap((p) => p.matches),
    ]);
}

/** Teams of a finished stage, best first. */
function stageRanking(
  spec: StageSpec,
  stage: PlayedStage,
  context: PlayContext,
  stages: readonly PlayedStage[],
  rankings: Rankings,
): TeamId[] {
  const table = stageTable(spec, stage, context, stages);
  if (table) return table.map((r) => r.teamId);
  const entrants = resolvedEntrants(spec, context, rankings) ?? [];
  return spec.kind === "KNOCKOUT"
    ? knockoutRanking(stage.matches, spec, entrants)
    : doubleEliminationRanking(stage.matches, entrants);
}

/**
 * Order after a knockout: teams still standing (in the order they came in), then everyone else by
 * how far they got, with a third-place match settling places 3 and 4.
 */
function knockoutRanking(
  matches: readonly Match[],
  spec: StageSpec,
  entrants: readonly TeamId[],
): TeamId[] {
  const last = Math.max(...matches.map((m) => m.round));
  const third =
    spec.survivors === 1 ? matches.find((m) => m.round === last && m.position === 2) : undefined;
  const reached = new Map<TeamId, number>(entrants.map((t) => [t, last + 1]));
  for (const m of matches) {
    const loser = loserOf(m);
    if (m !== third && loser !== null) reached.set(loser, m.round);
  }
  if (third?.winnerTeamId) reached.set(third.winnerTeamId, last - 0.5);
  return byAchievement(entrants, reached);
}

/** Champion, beaten finalist, then by how long a team lasted in the losers bracket. */
function doubleEliminationRanking(
  matches: readonly Match[],
  entrants: readonly TeamId[],
): TeamId[] {
  const reached = new Map<TeamId, number>(entrants.map((t) => [t, 0]));
  for (const m of matches) {
    const loser = loserOf(m);
    if (m.bracket === "LOSERS" && loser !== null) reached.set(loser, m.round);
  }
  const deciding = matches
    .filter((m) => m.bracket === "GRAND_FINAL" && m.winnerTeamId !== null)
    .sort((a, b) => b.round - a.round)[0];
  if (deciding) {
    reached.set(deciding.winnerTeamId as TeamId, Number.MAX_SAFE_INTEGER);
    const beaten = loserOf(deciding);
    if (beaten !== null) reached.set(beaten, Number.MAX_SAFE_INTEGER - 1);
  }
  return byAchievement(entrants, reached);
}

function byAchievement(entrants: readonly TeamId[], reached: Map<TeamId, number>): TeamId[] {
  // Sorting is stable, so equal achievements keep the order teams came in with.
  return [...entrants].sort((a, b) => (reached.get(b) ?? 0) - (reached.get(a) ?? 0));
}

/**
 * Rank the best teams in one place across groups, for each entry of `consumer` that asks for
 * them. They are compared per match, since groups can differ in size, and then arranged so that
 * nobody meets a team from its own group in round one if that is possible.
 */
function arrangeBest(
  consumer: StageSpec,
  context: PlayContext,
  stages: readonly PlayedStage[],
  rankings: Rankings,
): void {
  for (const entry of consumer.entries) {
    if (entry.from !== "BEST") continue;
    const groups = stages.filter((s) => s.specId === entry.stage);
    const groupOf = new Map<TeamId, string | null>();
    for (const g of groups) {
      const teamId = rankings[rankingKey(entry.stage, g.groupLabel)]?.[entry.place - 1];
      if (teamId !== undefined) groupOf.set(teamId, g.groupLabel);
    }
    if (groupOf.size < groups.length) continue;

    const best = compareAcrossGroups(
      new Set(groupOf.keys()),
      groups.flatMap((g) => g.matches),
      context,
    ).slice(0, entry.count);
    const key = bestKey(entry, consumer);
    const opponents = firstOpponentGroups(consumer, entry.stage, key, stages);
    const order = matchUp(
      best.length,
      best.length,
      (slot, i) => opponents.get(slot + 1) !== groupOf.get(best[i] as TeamId),
    );
    rankings[key] = order ? order.map((i) => best[i] as TeamId) : best;
  }
}

function compareAcrossGroups(
  candidates: ReadonlySet<TeamId>,
  matches: readonly Match[],
  context: PlayContext,
): TeamId[] {
  const tallies = tallyStandings(context.teams, matches, context.standings);
  const perMatch = new Map(
    [...tallies].map(([id, t]) => {
      const played = Math.max(1, t.played);
      return [
        id,
        {
          ...t,
          won: t.won / played,
          points: t.points / played,
          goalsFor: t.goalsFor / played,
          goalDifference: t.goalDifference / played,
        },
      ];
    }),
  );
  const tiebreakers = context.standings.tiebreakers.filter((t) => t !== "headToHead");
  return rankTeams(
    context.teams.filter((t) => candidates.has(t.id)),
    perMatch,
    matches,
    { ...context.standings, tiebreakers },
  );
}

/** For each rank of `key`, the group its first opponent in a bracket comes from. */
function firstOpponentGroups(
  consumer: StageSpec,
  origin: string,
  key: string,
  stages: readonly PlayedStage[],
): Map<number, string> {
  const opponents = new Map<number, string>();
  if (consumer.kind === "LEAGUE" || consumer.kind === "SWISS") return opponents;
  for (const m of stages.filter((s) => s.specId === consumer.id).flatMap((s) => s.matches)) {
    for (const [own, other] of [
      [m.homeSource, m.awaySource],
      [m.awaySource, m.homeSource],
    ]) {
      if (own?.type !== "groupRank" || own.group !== key || other?.type !== "groupRank") continue;
      const from = parseRankingKey(other.group);
      if (from.stage === origin && from.group !== null) opponents.set(own.rank, from.group);
    }
  }
  return opponents;
}

/** Sources of a stage's teams, strongest first. */
function entrantSources(spec: StageSpec, design: Design, bySeed: readonly DesignTeam[]): Source[] {
  const groupsOf = (stage: string) => {
    const origin = design.stages.find((s) => s.id === stage);
    return origin?.kind === "LEAGUE" ? origin.groups : 1;
  };
  const size = (entry: Entry) => {
    if (entry.from === "SEEDS") return (entry.last ?? bySeed.length) - entry.first + 1;
    if (entry.from === "BEST") return entry.count;
    return (entry.last - entry.first + 1) * groupsOf(entry.stage);
  };
  const total = spec.entries.reduce((sum, e) => sum + size(e), 0);
  const pairs =
    spec.kind === "KNOCKOUT"
      ? firstRoundPairs(total, spec.survivors)
      : spec.kind === "DOUBLE_ELIM"
        ? firstRoundPairs(total)
        : [];

  const entrants: Source[] = [];
  for (const entry of spec.entries) {
    if (entry.from === "SEEDS") {
      const teams = bySeed.slice(entry.first - 1, entry.last ?? bySeed.length);
      entrants.push(...teams.map((t): Source => ({ type: "team", teamId: t.id })));
    } else if (entry.from === "BEST") {
      const group = bestKey(entry, spec);
      for (let rank = 1; rank <= entry.count; rank++)
        entrants.push({ type: "groupRank", group, rank });
    } else {
      const groups = groupsOf(entry.stage);
      const labels =
        groups === 1 ? [null] : Array.from({ length: groups }, (_, g) => groupLabel(g));
      for (let rank = entry.first; rank <= entry.last; rank++) {
        const tier = labels.map((label): Source => ({
          type: "groupRank",
          group: rankingKey(entry.stage, label),
          rank,
        }));
        entrants.push(...bestRotation(entrants, tier, pairs));
      }
    }
  }
  return entrants;
}

/** The rotation of `tier` with the fewest first-round meetings inside one group. */
function bestRotation(
  placed: readonly Source[],
  tier: Source[],
  pairs: ReadonlyArray<[number, number | null]>,
): Source[] {
  const clashes = (order: Source[]) => {
    const all = [...placed, ...order];
    const groupAt = (seed: number) => {
      const source = all[seed - 1];
      return source?.type === "groupRank" ? source.group : undefined;
    };
    return pairs.filter(([a, b]) => {
      const group = groupAt(a);
      return b !== null && group !== undefined && group === groupAt(b);
    }).length;
  };
  let best = tier;
  let fewest = clashes(tier);
  for (let k = 1; k < tier.length && fewest > 0; k++) {
    const rotation = [...tier.slice(k), ...tier.slice(0, k)];
    const clashing = clashes(rotation);
    if (clashing < fewest) [best, fewest] = [rotation, clashing];
  }
  return best;
}

function drawLeague(
  spec: StageSpec,
  entrants: readonly Source[],
  bySeed: readonly DesignTeam[],
  seed: number,
): Source[][] {
  const regions = new Map(bySeed.map((t) => [t.id, t.region]));
  // Slots are drawn by position, so teams that are not known yet are spread the same way.
  const slots = entrants.map((source, i) => ({
    id: String(i),
    region: source.type === "team" ? regions.get(source.teamId) : null,
  }));
  return drawGroups(slots, spec.groups, {
    method: spec.draw,
    seed,
    maxPerRegion: spec.maxPerRegion,
  }).map((group) => group.map((i) => entrants[Number(i)] as Source));
}

function drawnEntrants(
  spec: StageSpec,
  entrants: Source[],
  bySeed: readonly DesignTeam[],
  seed: number,
): Source[] {
  if (spec.draw === "SEEDED") return entrants;
  const ids = new Set(entrants.map((s) => (s.type === "team" ? s.teamId : null)));
  const teams = bySeed
    .filter((t) => ids.has(t.id))
    .map((t) => ({ id: t.id, region: spec.maxPerRegion ? t.region : null }));
  const survivors = spec.kind === "KNOCKOUT" ? spec.survivors : 1;
  return drawBracket(teams, { method: spec.draw, seed, survivors }).map((teamId): Source => ({
    type: "team",
    teamId,
  }));
}

function leagueMatches(members: readonly Source[], legs: number, stageId: StageId): Match[] {
  const perRound = new Map<number, number>();
  const slots = members.map((_, i) => String(i));
  return generateRoundRobin(slots, { legs }).fixtures.map((f) => {
    const position = (perRound.get(f.round) ?? 0) + 1;
    perRound.set(f.round, position);
    return createMatch({
      id: `${stageId}-r${f.round}m${position}`,
      stageId,
      round: f.round,
      position,
      homeSource: members[Number(f.homeTeamId)],
      awaySource: members[Number(f.awayTeamId)],
    });
  });
}

/** The teams of a stage in entry order, or null while some are still unknown. */
function resolvedEntrants(
  spec: StageSpec,
  context: PlayContext,
  rankings: Rankings,
): TeamId[] | null {
  const teams: TeamId[] = [];
  for (const source of entrantSources(spec, context.design, orderBySeed(context.teams))) {
    if (source.type === "team") teams.push(source.teamId);
    if (source.type !== "groupRank") continue;
    const ranking = rankings[source.group];
    if (ranking === undefined) return null;
    const teamId = ranking[source.rank - 1];
    if (teamId !== undefined) teams.push(teamId);
  }
  return teams;
}

function participants(match: Match): TeamId[] {
  return [match.homeTeamId, match.awayTeamId].filter((t): t is TeamId => t !== null);
}
