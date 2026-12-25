import type { DrawMethod } from "./draw";
import { bracketSize } from "./seeding";
import { swissMatchCount, swissRoundLimit } from "./swiss";
import { winsNeeded, type TieRule } from "./tie";
import type { SwissEnding } from "./types";

export type StageKind = "LEAGUE" | "SWISS" | "KNOCKOUT" | "DOUBLE_ELIM";

/** Where some of a stage's teams come from. Entries are listed strongest first. */
export type Entry =
  /** Teams by overall seed. `last: null` means everyone from `first` on. */
  | { from: "SEEDS"; first: number; last: number | null }
  /** Finishing places of an earlier stage: in each of its groups, or overall without groups. */
  | { from: "PLACES"; stage: string; first: number; last: number }
  /**
   * The best `count` of the teams finishing in `place` across an earlier stage's groups, or with
   * `orLower` of all teams from that place down (wild cards).
   */
  | { from: "BEST"; stage: string; place: number; count: number; orLower?: boolean };

/** Places of a table with a meaning of their own. Display only, e.g. relegation. */
export interface Zone {
  name: string;
  first: number;
  last: number;
  tone: "UP" | "DOWN";
}

export interface StageSpec {
  /** Unique within the design, e.g. "s1". Part of match ids. */
  id: string;
  name: string;
  kind: StageKind;
  entries: Entry[];
  /** How matches are decided. Two legs are for knockouts only. */
  tie: TieRule;
  /** A different rule for the final, e.g. best of 5 after best of 3. Knockout only. */
  finalTie?: TieRule;
  draw: DrawMethod;
  /** Most teams of one region in a group; in a drawn bracket, keep regions apart in round one. */
  maxPerRegion?: number;
  /** League: number of groups, and how often everyone meets. */
  groups: number;
  legs: number;
  /** Names of the groups in order, e.g. "Premier Division". Letters for those left out. */
  groupNames?: string[];
  /** One table: after `legs`, how many opponents each team meets once more. */
  extraMeetings?: number;
  /** How often teams of different groups meet. These matches count in the group tables. */
  crossLegs?: number;
  /** Also show one table of all groups together. */
  overallTable?: boolean;
  /** As the last stage: every group has its own winner, and there is no overall champion. */
  separateWinners?: boolean;
  /** League: earlier results that count in this table too. */
  carryOver: "NONE" | "HEAD_TO_HEAD" | "ALL";
  zones: Zone[];
  /** Swiss: rounds to play. */
  rounds: number;
  /** Swiss: another way to end than after `rounds`. */
  ending?: SwissEnding;
  /** Knockout: stop when this many teams are left. */
  survivors: number;
  thirdPlaceMatch: boolean;
  /** Double elimination: play a second grand final if needed. */
  grandFinalReset: boolean;
}

/** A tournament made of stages, played in order. The last one decides the champion. */
export interface Design {
  stages: StageSpec[];
  /** Seed of every random draw, fixed when the tournament starts. */
  drawSeed: number;
}

export interface DesignProblem {
  /** Stage the problem is in, or null for the design as a whole. */
  stage: string | null;
  message: string;
}

export interface StageSummary {
  id: string;
  entrants: number;
  /** Teams per group; one number without groups. */
  groupSizes: number[];
  /** Most matches this stage can have (a tie counts once). */
  matches: number;
  /** What happens to each place: the stage it leads to, or null for going out. */
  exits: StageExit[];
}

export interface StageExit {
  first: number;
  last: number;
  to: string | null;
  /** Only the best this many across groups, or null for all of them. */
  best: number | null;
}

export interface DesignCheck {
  problems: DesignProblem[];
  stages: StageSummary[];
}

/**
 * Most matches a tournament can have, in every format. A page with this many is about 0.7 MB, and
 * scheduling them takes well under a second.
 */
export const MAX_MATCHES = 1500;

/**
 * Check that a design works for `teamCount` teams, and summarise what each stage does. Problems
 * are written for an organizer. A design without problems can be started.
 *
 * @example
 * checkDesign(groupsThenKnockout, 16).problems; // []
 */
export function checkDesign(design: Design, teamCount: number): DesignCheck {
  const problems: DesignProblem[] = [];
  const summaries = new Map<string, StageSummary>();
  const names = new Map(design.stages.map((s) => [s.id, s.name]));
  const taken = new Map<string, string>();
  const seedUse = new Array<number>(teamCount + 1).fill(0);

  for (const spec of design.stages) {
    const problem = (message: string) => problems.push({ stage: spec.id, message });
    if (summaries.has(spec.id)) problem("Two stages have the same id");
    if (spec.entries.length === 0) problem("Choose which teams play in this stage");

    const before = problems.length;
    let entrants = 0;
    for (const entry of spec.entries) {
      if (entry.from === "SEEDS") {
        const last = entry.last ?? teamCount;
        if (entry.first > last || last > teamCount) {
          problem(
            `It starts with numbers ${entry.first} to ${entry.last ?? "the last"} of the team list, but there are ${count(teamCount, "team")}`,
          );
          continue;
        }
        for (let seed = entry.first; seed <= last; seed++) seedUse[seed] = (seedUse[seed] ?? 0) + 1;
        entrants += last - entry.first + 1;
        continue;
      }
      const origin = summaries.get(entry.stage);
      const name = names.get(entry.stage);
      if (!origin || name === undefined) {
        problem(
          name === undefined
            ? "Some teams come from a stage that no longer exists"
            : `Some teams come from ${name}, which must be played before this stage`,
        );
        continue;
      }
      const originProblem = entryProblem(entry, origin, name);
      if (originProblem) {
        problem(originProblem);
        continue;
      }
      const [first, last] =
        entry.from === "PLACES"
          ? [entry.first, entry.last]
          : [entry.place, entry.orLower ? Math.max(...origin.groupSizes) : entry.place];
      for (let place = first; place <= last; place++) {
        const key = `${entry.stage}:${place}`;
        const other = taken.get(key);
        if (other !== undefined)
          problem(`Place ${place} of ${name} already goes to ${names.get(other) ?? "a stage"}`);
        taken.set(key, spec.id);
      }
      const best = entry.from === "BEST" ? entry.count : null;
      entrants += best ?? (last - first + 1) * origin.groupSizes.length;
      origin.exits.push({ first, last, to: spec.id, best });
    }

    const groups = spec.kind === "LEAGUE" ? spec.groups : 1;
    const groupSizes = Array.from(
      { length: groups },
      (_, g) => Math.floor(entrants / groups) + (g < entrants % groups ? 1 : 0),
    );
    // Wrong entries make every other number wrong too, so report only those first.
    if (problems.length === before) stageProblems(spec, entrants, groupSizes).forEach(problem);
    summaries.set(spec.id, {
      id: spec.id,
      entrants,
      groupSizes,
      matches: matchCount(spec, entrants, groupSizes),
      exits: [],
    });
  }

  const stages = [...summaries.values()].map((s) => ({ ...s, exits: completeExits(s) }));
  overallProblems(design, seedUse, stages).forEach((p) => problems.push(p));
  return { problems, stages };
}

function entryProblem(
  entry: Exclude<Entry, { from: "SEEDS" }>,
  origin: StageSummary,
  name: string,
): string | null {
  const first = entry.from === "PLACES" ? entry.first : entry.place;
  const last = entry.from === "PLACES" ? entry.last : entry.place;
  const groups = origin.groupSizes.length;
  const smallest = Math.min(...origin.groupSizes);
  if (first > last) return `The places taken from ${name} are the wrong way round`;
  if (last > smallest) {
    const where = groups > 1 ? " in its smallest group" : "";
    return `Place ${last} of ${name} is chosen, but it has ${count(smallest, "team")}${where}`;
  }
  if (entry.from === "BEST") {
    if (groups < 2) return `${name} has no groups to compare. Choose its places instead`;
    if (entry.orLower) {
      const available = origin.groupSizes.reduce((sum, n) => sum + n - entry.place + 1, 0);
      return entry.count > available
        ? `${name} has only ${count(available, "team")} from place ${entry.place} down`
        : null;
    }
    if (entry.count >= groups)
      return `${name} has ${groups} groups, so choose at most ${groups - 1} of the teams in one place`;
  }
  return null;
}

function stageProblems(spec: StageSpec, entrants: number, groupSizes: number[]): string[] {
  if (spec.entries.length === 0) return [];
  if (entrants < 2) return ["At least 2 teams are needed"];
  const teams = count(entrants, "team");
  const problems: string[] = [];
  if (Math.min(...groupSizes) < 2)
    problems.push(`${teams} cannot fill ${spec.groups} groups of at least 2`);
  if (spec.kind === "KNOCKOUT" && spec.survivors >= entrants)
    problems.push(`${teams} enter, so fewer than ${entrants} can be left at the end`);
  if (spec.kind === "SWISS" && swissRoundLimit(spec.rounds, spec.ending) > entrants - 1)
    problems.push(
      `${teams} can play at most ${count(entrants - 1, "round")} without meeting twice`,
    );
  if (spec.kind === "LEAGUE" && spec.extraMeetings) {
    if (spec.groups > 1) problems.push("Extra meetings with some opponents need one table");
    else if (entrants % 2 === 1)
      problems.push("Extra meetings need an even number of teams, so that all play as often");
    else if (spec.extraMeetings > entrants - 1)
      problems.push(`${teams} can meet at most ${entrants - 1} opponents once more`);
  }
  if (spec.kind !== "KNOCKOUT" && spec.tie.type === "TWO_LEGS")
    problems.push("Two-legged ties are for knockouts. In a league, let everyone meet twice");
  if (
    spec.draw !== "SEEDED" &&
    spec.draw !== "BLOCKS" &&
    !spec.entries.every((e) => e.from === "SEEDS")
  )
    problems.push("Only teams that start in this stage can be drawn at random or by region");
  if (spec.draw === "REGIONAL" && spec.kind !== "LEAGUE")
    problems.push("Grouping by region needs a league");
  if (spec.draw === "BLOCKS" && spec.kind !== "LEAGUE")
    problems.push("Divisions by strength need a league");
  const named = (spec.groupNames ?? []).slice(0, spec.groups).filter((n) => n !== "");
  if (new Set(named.map((n) => n.toLowerCase())).size < named.length)
    problems.push("Two groups have the same name");
  if (
    spec.carryOver !== "NONE" &&
    (spec.groups > 1 || spec.entries.some((e) => e.from !== "PLACES"))
  )
    problems.push("Earlier results can only count in one table of teams from earlier stages");
  const largest = Math.max(...groupSizes);
  for (const zone of spec.zones) {
    if (zone.first > zone.last || zone.last > largest)
      problems.push(`${zone.name} marks places this table does not have`);
  }
  return problems;
}

function overallProblems(
  design: Design,
  seedUse: number[],
  stages: StageSummary[],
): DesignProblem[] {
  const problems: DesignProblem[] = [];
  const last = design.stages[design.stages.length - 1];
  if (!last) return [{ stage: null, message: "Add a stage" }];

  const seeds = (test: (uses: number) => boolean) =>
    range(seedUse.flatMap((uses, seed) => (seed > 0 && test(uses) ? [seed] : [])));
  const missing = seeds((uses) => uses === 0);
  const twice = seeds((uses) => uses > 1);
  if (missing)
    problems.push({ stage: null, message: `No stage takes number ${missing} of the team list` });
  if (twice)
    problems.push({
      stage: null,
      message: `More than one stage takes number ${twice} of the team list`,
    });

  if (last.kind === "LEAGUE" && last.groups > 1 && !last.separateWinners)
    problems.push({
      stage: last.id,
      message:
        "The last stage decides the champion, so it needs a single group, or a winner for each group",
    });
  for (const spec of design.stages) {
    const leadsOn = stages.find((s) => s.id === spec.id)?.exits.some((e) => e.to !== null);
    if (spec.kind === "SWISS" && spec.ending?.type === "CLEAR_LEADER" && leadsOn)
      problems.push({
        stage: spec.id,
        message: "It can only end early if no other stage needs its places",
      });
  }
  if (last.kind === "KNOCKOUT" && last.survivors > 1)
    problems.push({
      stage: last.id,
      message: "The last stage decides the champion, so it must go on until one team is left",
    });

  const tooMany = matchLimitProblem(stages);
  if (tooMany) problems.push({ stage: null, message: tooMany });
  return problems;
}

/**
 * What to say when stages have more matches than allowed, or null when they do not.
 *
 * @example
 * matchLimitProblem(checkDesign(league, 8).stages); // null
 */
export function matchLimitProblem(stages: readonly StageSummary[]): string | null {
  const total = stages.reduce((sum, s) => sum + s.matches, 0);
  if (total <= MAX_MATCHES) return null;
  return `This makes ${total} matches. The limit is ${MAX_MATCHES}. Use fewer teams or rounds, or more groups`;
}

function matchCount(spec: StageSpec, entrants: number, groupSizes: number[]): number {
  if (entrants < 2) return 0;
  switch (spec.kind) {
    case "LEAGUE":
      return (
        groupSizes.reduce((sum, n) => sum + ((n * (n - 1)) / 2) * spec.legs, 0) +
        (spec.groups === 1 ? Math.floor(entrants / 2) * (spec.extraMeetings ?? 0) : 0) +
        (groupSizes.reduce((sum, n) => sum + n * (entrants - n), 0) / 2) * (spec.crossLegs ?? 0)
      );
    case "SWISS":
      return swissMatchCount(entrants, spec.rounds, spec.ending);
    case "DOUBLE_ELIM":
      return 2 * entrants - 2 + (spec.grandFinalReset ? 1 : 0);
    case "KNOCKOUT": {
      const third = spec.thirdPlaceMatch && spec.survivors === 1 && bracketSize(entrants) > 2;
      // With three teams one semi-final is a bye, so nobody is left to play for third.
      return Math.max(0, entrants - spec.survivors) + (third && entrants > 3 ? 1 : 0);
    }
  }
}

/** Exits in order of place, with the gaps filled by going out. */
function completeExits(summary: StageSummary): StageExit[] {
  const size = Math.max(...summary.groupSizes);
  const exits: StageExit[] = [];
  let next = 1;
  for (const exit of [...summary.exits].sort((a, b) => a.first - b.first)) {
    if (exit.first > next) exits.push({ first: next, last: exit.first - 1, to: null, best: null });
    exits.push(exit);
    next = Math.max(next, exit.last + 1);
  }
  if (next <= size) exits.push({ first: next, last: size, to: null, best: null });
  return exits;
}

/**
 * What a group is called: its own name, or "Group A".
 *
 * @example
 * groupTitle({ groupNames: ["North"] }, "A"); // "North"
 */
export function groupTitle(spec: Pick<StageSpec, "groupNames"> | null | undefined, label: string) {
  const index = [...label].reduce((sum, c) => sum * 26 + c.charCodeAt(0) - 64, 0) - 1;
  return spec?.groupNames?.[index] || `Group ${label}`;
}

/**
 * The rule for one match: a knockout's final can have its own.
 *
 * @example
 * tieRuleFor(playOffs, { round: 3, position: 1 }, 3); // { type: "BEST_OF", games: 7 }
 */
export function tieRuleFor(
  spec: StageSpec,
  match: { round: number; position: number },
  lastRound: number,
): TieRule {
  const isFinal =
    spec.kind === "KNOCKOUT" &&
    spec.survivors === 1 &&
    match.round === lastRound &&
    match.position === 1;
  return (isFinal ? spec.finalTie : undefined) ?? spec.tie;
}

/**
 * The score a walkover gives: a series won outright, otherwise `fallback`.
 *
 * @example
 * walkoverScoreFor({ type: "BEST_OF", games: 5 }, { winner: 3, loser: 0 }); // { winner: 3, loser: 0 }
 */
export function walkoverScoreFor(
  rule: TieRule,
  fallback: { winner: number; loser: number },
): { winner: number; loser: number } {
  return rule.type === "BEST_OF" ? { winner: winsNeeded(rule.games), loser: 0 } : fallback;
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/** "3", "3 to 5", or "3 and others" for a sorted list of seeds; empty for none. */
function range(seeds: number[]): string {
  const first = seeds[0];
  const last = seeds[seeds.length - 1];
  if (first === undefined || last === undefined) return "";
  if (first === last) return String(first);
  return last - first === seeds.length - 1 ? `${first} to ${last}` : `${first} and others`;
}
