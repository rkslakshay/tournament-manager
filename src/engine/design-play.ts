import type { Design, Entry, StageSpec } from "./design";
import { buildDoubleElimination } from "./double-elimination";
import { drawBracket, drawGroups, matchUp } from "./draw";
import { groupLabel } from "./group-knockout";
import { createMatch, hasResult, loserOf } from "./match";
import { propagate } from "./propagation";
import { generateRoundRobin } from "./round-robin";
import { firstRoundPairs, orderBySeed } from "./seeding";
import { buildSingleElimination } from "./single-elimination";
import { adjustTallies, countedMatches, tallyStandings, voidedLast, type Tally } from "./standings";
import { advanceSwiss, swissStandings } from "./swiss";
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
  /** Null without groups, and for the matches between teams of different groups. */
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
      case "LEAGUE": {
        const groups = drawLeague(spec, entrants, bySeed, seed);
        const single = spec.groups === 1;
        groups.forEach((members, g) =>
          add(spec, single ? "ROUND_ROBIN" : "GROUP", single ? null : groupLabel(g), (id) =>
            leagueMatches([members], spec.legs, id, single ? spec.extraMeetings : 0),
          ),
        );
        if (!single && spec.crossLegs)
          add(spec, "GROUP", null, (id) => leagueMatches(groups, spec.crossLegs as number, id));
        break;
      }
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
    const parts = stages.filter((s) => s.specId === spec.id);
    const finished = new Map<StageId, boolean>();
    for (const part of parts) {
      let matches: Match[];
      if (spec.kind === "SWISS") {
        const swiss = settleSwiss(spec, part, context, rankings, settled);
        matches = swiss.matches;
        finished.set(part.id, swiss.complete);
      } else {
        matches = settleSlots(part, rankings, settled);
        const done = matches.length > 0 && matches.every((m) => m.status === "FINISHED");
        finished.set(part.id, done);
      }
      played = played.map((s) => (s.id === part.id ? { ...part, matches } : s));
      settled.matches.push(...matches);
    }
    if (![...finished.values()].every(Boolean)) settled.complete = false;
    // Matches between groups count in every table, so no group is decided before they are over.
    if (parts.some((p) => isBetweenGroups(spec, p) && !finished.get(p.id))) continue;
    for (const part of played.filter((s) => finished.get(s.id) && !isBetweenGroups(spec, s)))
      rankings[rankingKey(spec.id, part.groupLabel)] = stageRanking(
        spec,
        part,
        context,
        played,
        rankings,
      );
  }
  return settled;
}

/** True for the part of a league that holds the matches between its groups. */
export function isBetweenGroups(spec: StageSpec, stage: Pick<PlayedStage, "groupLabel">): boolean {
  return spec.kind === "LEAGUE" && spec.groups > 1 && stage.groupLabel === null;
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
): { matches: Match[]; complete: boolean } {
  const entrants = resolvedEntrants(spec, context, rankings);
  const paired = new Set(stage.matches.flatMap(participants));
  const sameTeams =
    entrants !== null && entrants.length === paired.size && entrants.every((t) => paired.has(t));

  const drop = (gone: readonly Match[]) => {
    settled.removed.push(...gone.map((m) => m.id));
    settled.invalidated.push(
      ...gone.filter((m) => hasResult(m) || m.status === "LIVE").map((m) => m.id),
    );
  };
  if (!sameTeams) drop(stage.matches);
  if (entrants === null) return { matches: [], complete: false };

  const teams = new Map(context.teams.map((t) => [t.id, t]));
  const { matches, added, removed, complete } = advanceSwiss(
    entrants.map((id, i) => ({ ...(teams.get(id) as Team), seed: i + 1 })),
    sameTeams ? stage.matches : [],
    context.standings,
    {
      rounds: spec.rounds,
      ending: spec.ending,
      stageId: stage.id,
      idPrefix: `${stage.id}-`,
      adjustedIn: spec.id,
    },
  );
  drop(removed);
  settled.added.push(...added.map((m) => m.id));
  return { matches, complete };
}

/**
 * A stage's table, with earlier results and matches between groups counted if the design says
 * so. Null for brackets and for those matches themselves. Empty until the stage's teams are known.
 */
export function stageTable(
  spec: StageSpec,
  stage: PlayedStage,
  context: PlayContext,
  stages: readonly PlayedStage[],
): Array<StandingRow & { buchholz?: number }> | null {
  if (spec.kind === "KNOCKOUT" || spec.kind === "DOUBLE_ELIM") return null;
  if (isBetweenGroups(spec, stage)) return null;
  const present = new Set(stage.matches.flatMap(participants));
  const members = orderBySeed(context.teams).filter((t) => present.has(t.id));
  if (spec.kind === "SWISS")
    return swissStandings(members, stage.matches, context.standings, spec.ending, [spec.id]);

  const between = stages.filter((s) => s.specId === spec.id && isBetweenGroups(spec, s));
  const matches = countedMatches(context.teams, [
    ...earlierMatches(spec, context.design, stages),
    ...stage.matches,
    ...between.flatMap((s) => s.matches),
  ]);
  // Opponents can be in no table here: they went elsewhere, or are in another group.
  const tallied = spec.carryOver === "ALL" || between.length > 0 ? context.teams : members;
  const tallies = tallyStandings(tallied, matches, context.standings);
  adjustTallies(tallies, context.teams, adjustedStages(spec, context.design));
  const order = voidedLast(rankTeams(members, tallies, matches, context.standings), context.teams);
  return order.map((id, i) => ({ ...(tallies.get(id) as Tally), rank: i + 1 }));
}

/**
 * One table of all groups of a stage, in the order used for the best teams of one place: per
 * match, and without head-to-head. Empty until the teams are known.
 */
export function overallTable(
  spec: StageSpec,
  context: PlayContext,
  stages: readonly PlayedStage[],
): StandingRow[] {
  const matches = stages.filter((s) => s.specId === spec.id).flatMap((s) => s.matches);
  const { order, tallies } = compareAcrossGroups(
    new Set(matches.flatMap(participants)),
    matches,
    context,
    spec.id,
  );
  return order.map((id, i) => ({ ...(tallies.get(id) as Tally), rank: i + 1 }));
}

/** The stages whose point adjustments a table includes: its own, and those it carries fully. */
function adjustedStages(spec: StageSpec, design: Design): string[] {
  if (spec.carryOver !== "ALL") return [spec.id];
  const origins = new Set(spec.entries.flatMap((e) => (e.from === "SEEDS" ? [] : [e.stage])));
  return [
    spec.id,
    ...design.stages
      .filter((s) => s.kind === "LEAGUE" && origins.has(s.id))
      .flatMap((s) => adjustedStages(s, design)),
  ];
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
    const parts = stages.filter((s) => s.specId === entry.stage);
    const groups = parts.filter((s) => s.groupLabel !== null);
    const groupOf = new Map<TeamId, string | null>();
    for (const g of groups) {
      const ranking = rankings[rankingKey(entry.stage, g.groupLabel)] ?? [];
      const end = entry.orLower ? undefined : entry.place;
      for (const teamId of ranking.slice(entry.place - 1, end)) groupOf.set(teamId, g.groupLabel);
    }
    if (groups.some((g) => !rankings[rankingKey(entry.stage, g.groupLabel)])) continue;

    const best = compareAcrossGroups(
      new Set(groupOf.keys()),
      parts.flatMap((g) => g.matches),
      context,
      entry.stage,
    ).order.slice(0, entry.count);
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
  allMatches: readonly Match[],
  context: PlayContext,
  stage: string,
): { order: TeamId[]; tallies: Map<TeamId, Tally> } {
  const matches = countedMatches(context.teams, allMatches);
  const tallies = tallyStandings(context.teams, matches, context.standings);
  adjustTallies(tallies, context.teams, [stage]);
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
  const order = rankTeams(
    context.teams.filter((t) => candidates.has(t.id)),
    perMatch,
    matches,
    { ...context.standings, tiebreakers },
  );
  return { order: voidedLast(order, context.teams), tallies };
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

/** Every meeting inside one group, or between the teams of several. */
function leagueMatches(
  groups: ReadonlyArray<readonly Source[]>,
  legs: number,
  stageId: StageId,
  extraMeetings = 0,
): Match[] {
  const members = groups.flatMap((group, g) => group.map((source) => ({ source, g })));
  const at = (slot: TeamId) => members[Number(slot)] as { source: Source; g: number };
  const fixtures = generateRoundRobin(
    members.map((_, i) => String(i)),
    { legs, extraMeetings },
  ).fixtures.filter((f) => groups.length === 1 || at(f.homeTeamId).g !== at(f.awayTeamId).g);
  // Rounds that only had meetings inside a group are gone, so number them again.
  const rounds = [...new Set(fixtures.map((f) => f.round))];
  const perRound = new Map<number, number>();
  return fixtures.map((f) => {
    const round = rounds.indexOf(f.round) + 1;
    const position = (perRound.get(round) ?? 0) + 1;
    perRound.set(round, position);
    return createMatch({
      id: `${stageId}-r${round}m${position}`,
      stageId,
      round,
      position,
      homeSource: at(f.homeTeamId).source,
      awaySource: at(f.awayTeamId).source,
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
