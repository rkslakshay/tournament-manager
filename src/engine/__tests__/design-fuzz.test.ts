import { describe, expect, it } from "vitest";
import { newStage } from "@/lib/design-schema";
import { stageFlow } from "@/lib/stage-flow";
import { checkDesign, type Design, type Entry, type StageKind, type StageSpec } from "../design";
import {
  isBetweenGroups,
  planDesign,
  settleDesign,
  stageTable,
  type PlayContext,
  type PlayedStage,
} from "../design-play";
import { loserOf } from "../match";
import { createRng } from "../random";
import { DEFAULT_STANDINGS_CONFIG, type Match, type TeamId } from "../types";

/**
 * Designs nobody thought of: random stages, sizes and links, played with draws, walkovers and
 * corrections, and checked against rules written here rather than taken from the engine.
 */
/** 3000 passed on 2026-12-20 in 66 s; this many keep the suite quick. */
const DESIGNS = 150;
const KINDS: StageKind[] = ["LEAGUE", "LEAGUE", "SWISS", "KNOCKOUT", "DOUBLE_ELIM"];

type Pick = <T>(items: readonly T[]) => T;

/** A random design that `checkDesign` accepts for `teams` teams, or null. */
function randomDesign(teams: number, random: () => number): Design | null {
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick: Pick = (items) => items[int(0, items.length - 1)] as (typeof items)[number];
  const stages: StageSpec[] = [];
  /** First place of each stage that has not been sent anywhere yet. */
  const free = new Map<string, number>();
  let nextSeed = 1;

  const count = int(1, 5);
  for (let s = 1; s <= count; s++) {
    const id = `s${s}`;
    const last = s === count;
    const entries: Entry[] = [];
    for (const origin of stages) {
      if (random() < 0.35 && !(last && origin === stages.at(-1))) continue;
      const first = free.get(origin.id) as number;
      const size = checkDesign({ stages, drawSeed: 1 }, teams).stages.find(
        (x) => x.id === origin.id,
      );
      const smallest = Math.min(...(size?.groupSizes ?? [0]));
      if (first > smallest) continue;
      const to = Math.min(smallest, first + int(0, 3));
      entries.push({ from: "PLACES", stage: origin.id, first, last: to });
      free.set(origin.id, to + 1);
      if (origin.kind === "LEAGUE" && origin.groups > 1 && to < smallest && random() < 0.5) {
        const orLower = random() < 0.4;
        entries.push({
          from: "BEST",
          stage: origin.id,
          place: to + 1,
          count: int(1, orLower ? origin.groups + 1 : origin.groups - 1),
          ...(orLower && { orLower }),
        });
        free.set(origin.id, orLower ? 999 : to + 2);
      }
    }
    if (nextSeed <= teams && (s === 1 || last || random() < 0.3)) {
      const until = last ? null : random() < 0.6 ? null : int(nextSeed, teams);
      entries.push({ from: "SEEDS", first: nextSeed, last: until });
      nextSeed = until === null ? teams + 1 : until + 1;
    }
    const kind = pick(KINDS);
    const onlySeeds = entries.every((e) => e.from === "SEEDS");
    const separateWinners = last && random() < 0.3;
    const groups = last && !separateWinners ? 1 : int(1, 5);
    const ending =
      kind !== "SWISS"
        ? undefined
        : pick([
            undefined,
            { type: "RECORD" as const, wins: int(1, 3), losses: int(1, 3) },
            { type: "CLEAR_LEADER" as const },
          ]);
    stages.push(
      newStage(id, {
        name: `Stage ${s}`,
        kind,
        entries,
        draw: onlySeeds ? pick(["SEEDED", "POTS", "RANDOM", "BLOCKS"] as const) : "SEEDED",
        groups,
        legs: int(1, 3),
        ...(kind === "LEAGUE" && { separateWinners, crossLegs: random() < 0.3 ? int(1, 2) : 0 }),
        ...(ending && { ending }),
        carryOver:
          kind === "LEAGUE" && groups === 1 && entries.every((e) => e.from === "PLACES")
            ? pick(["NONE", "HEAD_TO_HEAD", "ALL"] as const)
            : "NONE",
        rounds: int(1, 5),
        survivors: last ? 1 : int(1, 4),
        thirdPlaceMatch: random() < 0.5,
        grandFinalReset: random() < 0.5,
      }),
    );
    free.set(id, 1);
  }
  const design = { stages, drawSeed: int(0, 99999) };
  return checkDesign(design, teams).problems.length === 0 ? design : null;
}

const present = (matches: readonly Match[]): TeamId[] =>
  [...new Set(matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]))]
    .filter((t): t is TeamId => t !== null)
    .sort();
const partsOf = (stages: PlayedStage[], id: string) => stages.filter((s) => s.specId === id);

function settle(ctx: PlayContext, stages: PlayedStage[]) {
  const settled = settleDesign(ctx, stages);
  const matches = (id: string) => settled.matches.filter((m) => m.stageId === id);
  return { settled, stages: stages.map((s) => ({ ...s, matches: matches(s.id) })) };
}

const score = (m: Match, [homeScore, awayScore]: readonly [number, number]): Match => ({
  ...m,
  status: "FINISHED",
  homeScore,
  awayScore,
  winnerTeamId: homeScore > awayScore ? m.homeTeamId : awayScore > homeScore ? m.awayTeamId : null,
  // An odd kind of result now and then: it must count like any other.
  decidedBy: homeScore === 3 || awayScore === 3 ? "WALKOVER" : "REGULAR",
});
const replace = (stages: PlayedStage[], changed: Match) =>
  stages.map((s) => ({ ...s, matches: s.matches.map((m) => (m.id === changed.id ? changed : m)) }));

const comparable = (stages: PlayedStage[]) =>
  stages.flatMap((s) => s.matches.map((m) => ({ ...m, decidedBy: m.decidedBy ?? null })));

/** Play everything that is open, in random order, and return the finished stages. */
function playOut(ctx: PlayContext, start: PlayedStage[], random: () => number): PlayedStage[] {
  let stages = start;
  for (let step = 0; step < 3000; step++) {
    const open = stages.flatMap((s) =>
      s.matches.filter((m) => m.status === "SCHEDULED").map((m) => [s, m] as const),
    );
    const next = open[Math.floor(random() * open.length)];
    if (!next) return stages;
    const [stage, match] = next;
    const table = ["ROUND_ROBIN", "GROUP", "SWISS"].includes(stage.type);
    const results = [
      [1, 0],
      [0, 2],
      [3, 0],
      [0, 3],
      [2, 1],
    ] as const;
    const toRecord =
      ctx.design.stages.find((s) => s.id === stage.specId)?.ending?.type === "RECORD";
    const drawn = table && !toRecord && random() < 0.25;
    const result = drawn ? ([1, 1] as const) : results[Math.floor(random() * results.length)]!;
    const after = settle(ctx, replace(stages, score(match, result)));
    expect(after.settled.invalidated).toEqual([]);
    stages = after.stages;
  }
  throw new Error("The tournament never ends");
}

/** Where every team of a finished stage came, per group, from the matches alone. */
function finalOrder(spec: StageSpec, part: PlayedStage, ctx: PlayContext, all: PlayedStage[]) {
  const table = stageTable(spec, part, ctx, all);
  if (table) return table.map((r) => r.teamId);
  return null;
}

function checkStage(spec: StageSpec, ctx: PlayContext, all: PlayedStage[]): void {
  const between = partsOf(all, spec.id).filter((p) => isBetweenGroups(spec, p));
  const parts = partsOf(all, spec.id).filter((p) => !between.includes(p));
  const summary = checkDesign(ctx.design, ctx.teams.length).stages.find((s) => s.id === spec.id)!;
  const sizes = parts.map((p) => present(p.matches).length).sort();
  expect(sizes).toEqual([...summary.groupSizes].sort());
  expect(present(parts.flatMap((p) => p.matches))).toHaveLength(summary.entrants);

  const crossing = spec.kind === "LEAGUE" && spec.groups > 1 ? (spec.crossLegs ?? 0) : 0;
  expect(between).toHaveLength(crossing > 0 ? 1 : 0);
  const groupOf = new Map(parts.flatMap((p) => present(p.matches).map((t) => [t, p.id] as const)));
  const meetings = new Map<string, number>();
  for (const m of between.flatMap((p) => p.matches)) {
    expect(groupOf.get(m.homeTeamId as string)).not.toBe(groupOf.get(m.awayTeamId as string));
    const pair = [m.homeTeamId, m.awayTeamId].sort().join();
    meetings.set(pair, (meetings.get(pair) ?? 0) + 1);
  }
  expect([...meetings.values()].every((n) => n === crossing)).toBe(true);
  const perTeam = (id: TeamId) =>
    parts
      .find((p) => p.id === groupOf.get(id))!
      .matches.filter((m) => [m.homeTeamId, m.awayTeamId].includes(id)).length +
    crossing *
      (summary.entrants - present(parts.find((p) => p.id === groupOf.get(id))!.matches).length);
  if (crossing > 0 && spec.carryOver === "NONE")
    for (const part of parts)
      for (const row of stageTable(spec, part, ctx, all)!)
        if (!ctx.teams.some((t) => t.voided)) expect(row.played).toBe(perTeam(row.teamId));

  for (const part of parts) {
    const { matches } = part;
    for (const m of matches) {
      expect(m.status).toBe("FINISHED");
      if (m.homeTeamId !== null) expect(m.homeTeamId).not.toBe(m.awayTeamId);
    }
    const members = present(matches);
    if (spec.kind === "LEAGUE") {
      const meetings = new Map<string, number>();
      for (const m of matches) {
        const pair = [m.homeTeamId, m.awayTeamId].sort().join();
        meetings.set(pair, (meetings.get(pair) ?? 0) + 1);
      }
      expect(meetings.size).toBe((members.length * (members.length - 1)) / 2);
      expect([...meetings.values()].every((n) => n === spec.legs)).toBe(true);
    }
    if (spec.kind === "SWISS") {
      const latest = Math.max(...matches.map((m) => m.round));
      const { ending } = spec;
      if (ending?.type === "RECORD") {
        expect(latest).toBeLessThanOrEqual(ending.wins + ending.losses - 1);
        const open = members.filter(
          (t) =>
            matches.filter((m) => m.winnerTeamId === t).length < ending.wins &&
            matches.filter((m) => loserOf(m) === t).length < ending.losses,
        );
        expect(open.length).toBeLessThanOrEqual(1);
      } else {
        for (let round = 1; round <= latest; round++)
          expect(present(matches.filter((m) => m.round === round))).toEqual(members);
        if (ending) expect(latest).toBeLessThanOrEqual(spec.rounds);
        else expect(latest).toBe(spec.rounds);
      }
      const byes = matches.filter((m) => m.awayTeamId === null).map((m) => m.homeTeamId);
      if (ending?.type !== "RECORD") expect(new Set(byes).size).toBe(byes.length);
    }
    const defeats = (team: TeamId) => matches.filter((m) => loserOf(m) === team).length;
    if (spec.kind === "KNOCKOUT") {
      expect(members.filter((t) => defeats(t) === 0)).toHaveLength(spec.survivors);
    }
    if (spec.kind === "DOUBLE_ELIM") {
      const most = members.map(defeats);
      expect(most.filter((n) => n < 2).length).toBeLessThanOrEqual(spec.grandFinalReset ? 1 : 2);
      expect(Math.max(...most)).toBeLessThanOrEqual(2);
    }
  }
}

/** Teams of a stage are exactly those its entries promise, and the diagram says the same. */
function checkLinks(ctx: PlayContext, all: PlayedStage[]): void {
  const { design, teams } = ctx;
  const flow = stageFlow(design, teams.length);
  for (const spec of design.stages) {
    const here = new Set(present(partsOf(all, spec.id).flatMap((p) => p.matches)));
    for (const entry of spec.entries) {
      if (entry.from === "SEEDS") {
        const own = teams.slice(entry.first - 1, entry.last ?? teams.length).map((t) => t.id);
        expect(own.every((t) => here.has(t))).toBe(true);
        continue;
      }
      const origin = design.stages.find((s) => s.id === entry.stage)!;
      const orders = partsOf(all, origin.id)
        .filter((p) => !isBetweenGroups(origin, p))
        .map((p) => finalOrder(origin, p, ctx, all));
      const lowest = Math.max(...orders.map((o) => o?.length ?? 0));
      const [first, last] =
        entry.from === "PLACES"
          ? [entry.first, entry.last]
          : [entry.place, entry.orLower ? lowest : entry.place];
      const sent = orders.flatMap((o) => (o ? o.slice(first - 1, last) : []));
      if (orders.every((o) => o !== null)) {
        const arrived = sent.filter((t) => here.has(t)).length;
        expect(arrived).toBe(entry.from === "PLACES" ? sent.length : entry.count);
      }
      const from = flow.nodes.find((n) => n.id === origin.id)!;
      const row = from.rows.findIndex((r) => r.first === first && r.last === last);
      expect(from.rows[row]?.to).toBe(spec.id);
      expect(flow.edges).toContainEqual(
        expect.objectContaining({ from: origin.id, row, to: spec.id }),
      );
    }
  }
  const links = design.stages.flatMap((s) => s.entries.filter((e) => e.from !== "SEEDS"));
  expect(flow.edges).toHaveLength(links.length);
}

describe("random designs", () => {
  it(
    "are played to the end with the right teams in every stage, also after a correction",
    { timeout: 60_000 },
    () => {
      const seen = new Map<string, number>();
      let played = 0;
      for (let seed = 1; played < DESIGNS; seed++) {
        const random = createRng(seed);
        const n = 2 + Math.floor(random() * 22);
        const design = randomDesign(n, random);
        if (!design) continue;
        played += 1;
        const count = (key: string) => seen.set(key, (seen.get(key) ?? 0) + 1);
        for (const s of design.stages) {
          count(s.kind);
          if (s.ending) count(s.ending.type);
          if (s.crossLegs && s.groups > 1) count("crossLegs");
          if (s.separateWinners && s.groups > 1) count("separateWinners");
          if (s.entries.some((e) => e.from === "BEST" && e.orLower)) count("orLower");
        }
        const teams = Array.from({ length: n }, (_, i) => ({
          id: `t${String(i + 1).padStart(2, "0")}`,
          name: `Team ${i + 1}`,
          seed: i + 1,
          // Now and then a team that was struck out, or had points taken away.
          ...(random() < 0.03 && { voided: true }),
          ...(random() < 0.05 && { adjustments: [{ points: -3, reason: "", stage: "s1" }] }),
        }));
        const ctx: PlayContext = { design, teams, standings: DEFAULT_STANDINGS_CONFIG };
        const consistent = (stages: PlayedStage[]) => {
          for (const spec of design.stages) checkStage(spec, ctx, stages);
          checkLinks(ctx, stages);
          const again = settle(ctx, stages);
          expect(again.stages).toEqual(stages);
          expect(again.settled.complete).toBe(true);
        };
        try {
          let stages = playOut(ctx, planDesign(ctx, "f-"), random);
          consistent(stages);

          // Turn a random result around, replay what it reset, and everything must fit again.
          const scored = stages.flatMap((s) => s.matches).filter((m) => m.homeScore !== null);
          const wrong = scored[Math.floor(random() * scored.length)] as Match;
          const flipped: [number, number] =
            (wrong.homeScore as number) > (wrong.awayScore as number) ? [0, 4] : [4, 0];
          const edited = settle(ctx, replace(stages, score(wrong, flipped)));
          stages = playOut(ctx, edited.stages, random);
          consistent(stages);

          // The same results entered from scratch give the same tournament. Swiss pairings are
          // left out: they are made from what was known at the time.
          if (design.stages.some((s) => s.kind === "SWISS")) continue;
          const results = new Map(stages.flatMap((s) => s.matches).map((m) => [m.id, m]));
          let fresh = planDesign(ctx, "f-");
          for (;;) {
            const open = fresh.flatMap((s) => s.matches).find((m) => m.status === "SCHEDULED");
            if (!open) break;
            const r = results.get(open.id) as Match;
            fresh = settle(
              ctx,
              replace(fresh, score(open, [r.homeScore as number, r.awayScore as number])),
            ).stages;
          }
          expect(comparable(fresh)).toEqual(comparable(stages));
        } catch (error) {
          throw new Error(`Design ${seed}, ${n} teams: ${JSON.stringify(design)}`, {
            cause: error,
          });
        }
      }
      // The generator must not quietly stop producing some kind of stage.
      for (const kind of KINDS) expect(seen.get(kind) ?? 0, kind).toBeGreaterThan(20);
      for (const option of ["RECORD", "CLEAR_LEADER", "crossLegs", "separateWinners", "orLower"])
        expect(seen.get(option) ?? 0, option).toBeGreaterThan(3);
    },
  );
});
