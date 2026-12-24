import type { Match, MatchId, StageId, TeamId } from "./types";

export interface ScheduleOptions {
  /** Venue ids. Each venue hosts at most one match per slot. */
  venues: readonly string[];
  /** Number of time slots, numbered 0..slots-1. The service maps them to real times. */
  slots: number;
  /** Slots a team must sit out between two of its matches (0 = back-to-back allowed). */
  minRestSlots: number;
  /** Stages behind each `groupRank` key, so matches wait for the whole group or stage. */
  groupStageIds?: Readonly<Record<string, StageId | readonly StageId[]>>;
}

export interface Assignment {
  matchId: MatchId;
  slot: number;
  venueId: string;
}

export interface ScheduleResult {
  /** Sorted by slot, then venue order. */
  assignments: Assignment[];
  /** Open matches that could not be placed (or depend on one that could not). */
  unscheduled: MatchId[];
}

interface TeamState {
  /** 1 for every slot the team plays in or rests in. */
  busy: Uint8Array;
  /** Matches still to place. */
  load: number;
}

interface Candidate {
  match: Match;
  index: number;
  teams: TeamState[];
  /** Its first option is in this slot or later. Taken slots never come free. */
  from: number;
  /** (slot, venue) options in the slots `from` up to, but not including, `until`. */
  options: number;
  until: number;
}

/**
 * Assign open matches to (slot, venue) pairs with a greedy, most-constrained-first heuristic.
 *
 * Hard constraints:
 * - a venue hosts one match per slot;
 * - a team plays at most once per slot, with `minRestSlots` free slots between its matches;
 * - a match comes after its feeders (`winner`/`loser` sources, or every match of the group a
 *   `groupRank` source draws from), with the same rest gap.
 *
 * FINISHED and LIVE matches are not scheduled and count as already played. At each step, among
 * matches whose feeders are placed, the one with the fewest feasible options (counted up to 32)
 * goes first (ties: busiest teams, then lower round, then input order) into its earliest option.
 * Matches that do not fit are reported, never dropped silently.
 *
 * @example
 * scheduleMatches(matches, { venues: ["Court 1", "Court 2"], slots: 8, minRestSlots: 1 });
 * // { assignments: [{ matchId: "r1m1", slot: 0, venueId: "Court 1" }, ...], unscheduled: [] }
 */
export function scheduleMatches(
  matches: readonly Match[],
  options: ScheduleOptions,
): ScheduleResult {
  validate(options);
  const { venues, slots, minRestSlots } = options;
  const open = matches.filter((m) => m.status !== "FINISHED" && m.status !== "LIVE");
  const teamStates = new Map<TeamId, TeamState>();
  const candidates = new Map<MatchId, Candidate>();
  for (const [index, match] of open.entries()) {
    const teams = teamsOf(match).map((id) => {
      const team = teamStates.get(id) ?? { busy: new Uint8Array(slots), load: 0 };
      team.load++;
      teamStates.set(id, team);
      return team;
    });
    candidates.set(match.id, { match, index, teams, from: 0, options: 0, until: 0 });
  }

  /** Matches waiting for each match, and how many each one still waits for. */
  const followers = new Map<MatchId, MatchId[]>(open.map((m) => [m.id, []]));
  const waitingFor = new Map<MatchId, number>();
  const stageMatches = Map.groupBy(matches, (m) => m.stageId);
  for (const match of open) {
    const feeders = dependenciesOf(match, stageMatches, options).filter((d) => candidates.has(d));
    waitingFor.set(match.id, feeders.length);
    for (const feeder of feeders) followers.get(feeder)?.push(match.id);
  }

  const venueTaken = new Set<string>();
  const freeVenues = new Array<number>(slots).fill(venues.length);
  const placed = new Set<MatchId>();
  const assignments: Assignment[] = [];

  let ready = [...candidates.values()].filter(({ match }) => waitingFor.get(match.id) === 0);
  for (const candidate of ready) countOptions(candidate, freeVenues);
  while (ready.length > 0) {
    const next = ready.reduce((best, c) => (compareCandidates(c, best) < 0 ? c : best));
    ready = ready.filter((c) => c !== next);
    // It does not fit, so neither does any match that waits for it: those never become ready.
    if (next.options === 0) continue;

    const { match, teams } = next;
    countOptions(next, freeVenues);
    const slot = next.from;
    const venueId = venues.find((v) => !venueTaken.has(`${slot}@${v}`)) as string;
    venueTaken.add(`${slot}@${venueId}`);
    freeVenues[slot]!--;
    for (const team of teams) {
      team.busy.fill(1, Math.max(0, slot - minRestSlots), slot + minRestSlots + 1);
      team.load--;
    }
    for (const other of ready) {
      if (other.teams.some((t) => teams.includes(t))) countOptions(other, freeVenues);
      else if (slot >= other.from && slot < other.until && isRested(other, slot)) {
        other.options--;
        extendOptions(other, freeVenues);
      }
    }
    placed.add(match.id);
    assignments.push({ matchId: match.id, slot, venueId });

    for (const id of followers.get(match.id) ?? []) {
      const follower = candidates.get(id) as Candidate;
      follower.from = Math.max(follower.from, slot + minRestSlots + 1);
      const left = (waitingFor.get(id) ?? 0) - 1;
      waitingFor.set(id, left);
      if (left > 0) continue;
      countOptions(follower, freeVenues);
      ready.push(follower);
    }
  }

  const venueOrder = new Map(venues.map((v, i) => [v, i]));
  const orderOf = (a: Assignment) => venueOrder.get(a.venueId) as number;
  assignments.sort((a, b) => a.slot - b.slot || orderOf(a) - orderOf(b));
  return { assignments, unscheduled: open.filter((m) => !placed.has(m.id)).map((m) => m.id) };
}

/** Fewest options first, then busiest teams, then lower round, then input order. */
function compareCandidates(a: Candidate, b: Candidate): number {
  const busiest = ({ teams }: Candidate) => teams.reduce((most, t) => Math.max(most, t.load), 0);
  return (
    a.options - b.options ||
    busiest(b) - busiest(a) ||
    a.match.round - b.match.round ||
    a.index - b.index
  );
}

/**
 * Options are counted only up to this many: a match with this many choices is not constrained,
 * and counting all of them for every ready match made large schedules quadratic in the slots.
 */
const OPTIONS_COUNTED = 32;

/**
 * Count the options from `from` on again. Only for a match whose teams just got busier: counting
 * for every match after every placement made scheduling cubic in the number of matches.
 */
function countOptions(candidate: Candidate, freeVenues: readonly number[]): void {
  candidate.options = 0;
  candidate.until = candidate.from;
  extendOptions(candidate, freeVenues);
}

/** Look at later slots until there are at least `OPTIONS_COUNTED` options, or no slots left. */
function extendOptions(candidate: Candidate, freeVenues: readonly number[]): void {
  while (candidate.options < OPTIONS_COUNTED && candidate.until < freeVenues.length) {
    const slot = candidate.until++;
    const free = freeVenues[slot] as number;
    if (free === 0 || !isRested(candidate, slot)) continue;
    if (candidate.options === 0) candidate.from = slot;
    candidate.options += free;
  }
}

/** Whether both teams can play in a slot. */
function isRested(candidate: Candidate, slot: number): boolean {
  return candidate.teams.every((t) => t.busy[slot] === 0);
}

/** Matches that must be played before this one can start. */
function dependenciesOf(
  match: Match,
  stageMatches: ReadonlyMap<StageId, readonly Match[]>,
  options: ScheduleOptions,
): MatchId[] {
  return [match.homeSource, match.awaySource].flatMap((source) => {
    if (source === null) return [];
    if (source.type === "winner" || source.type === "loser") return [source.matchId];
    if (source.type === "groupRank") {
      const stageIds = [options.groupStageIds?.[source.group] ?? []].flat();
      return stageIds.flatMap((id) => stageMatches.get(id) ?? []).map((m) => m.id);
    }
    return [];
  });
}

function teamsOf(match: Match): TeamId[] {
  return [match.homeTeamId, match.awayTeamId].filter((t): t is TeamId => t !== null);
}

function validate(options: ScheduleOptions): void {
  if (options.venues.length === 0) throw new Error("Need at least one venue");
  if (!Number.isInteger(options.slots) || options.slots < 0)
    throw new Error("slots must be a non-negative integer");
  if (!Number.isInteger(options.minRestSlots) || options.minRestSlots < 0) {
    throw new Error("minRestSlots must be a non-negative integer");
  }
}
