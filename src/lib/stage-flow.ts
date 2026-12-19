import { checkDesign, type Design, type StageSpec, type StageSummary } from "@/engine/design";
import type { TieRule } from "@/engine/tie";
import { ordinal } from "./match-labels";

export const FLOW = { node: 204, gap: 56, row: 24, head: 76, stack: 28, lane: 14 } as const;

/** A finishing place, or several, and what they lead to. */
export interface FlowRow {
  first: number;
  last: number;
  places: string;
  text: string;
  /** Stage reached, or null for going out, staying, or winning. */
  to: string | null;
  tone: "WINNER" | "THROUGH" | "ZONE_DOWN" | "OUT";
}

export interface FlowNode {
  id: string;
  name: string;
  facts: string[];
  rows: FlowRow[];
  x: number;
  y: number;
  height: number;
}

export interface FlowEdge {
  from: string;
  row: number;
  to: string;
  /** Height to pass at when the line skips a column, so it never runs behind a box. */
  over: number | null;
}

export interface Flow {
  nodes: FlowNode[];
  edges: FlowEdge[];
  width: number;
  height: number;
  matches: number;
}

/**
 * How one match is decided, in a few words.
 *
 * @example
 * tieText({ type: "BEST_OF", games: 5 }); // "best of 5"
 */
export function tieText(rule: TieRule): string {
  if (rule.type === "SINGLE") return "single matches";
  if (rule.type === "TWO_LEGS") return rule.awayGoals ? "two legs, away goals count" : "two legs";
  return `best of ${rule.games}`;
}

/**
 * A design as a diagram: one box per stage, in columns by when it can start, with a row for every
 * group of finishing places and a line to the stage those lead to.
 *
 * @example
 * stageFlow(groupsThenKnockout, 16).edges; // [{ from: "s1", row: 0, to: "s2", over: null }]
 */
export function stageFlow(design: Design, teamCount: number): Flow {
  const summaries = new Map(checkDesign(design, teamCount).stages.map((s) => [s.id, s]));
  const names = new Map(design.stages.map((s) => [s.id, s.name]));
  const column = new Map<string, number>();
  for (const spec of design.stages) {
    const before = spec.entries.map((e) => (e.from === "SEEDS" ? -1 : (column.get(e.stage) ?? -1)));
    column.set(spec.id, Math.max(-1, ...before) + 1);
  }

  const lastId = design.stages.at(-1)?.id;
  const columns: FlowNode[][] = [];
  for (const spec of design.stages) {
    const summary = summaries.get(spec.id);
    if (!summary) continue;
    const at = column.get(spec.id) ?? 0;
    const rows = rowsOf(spec, summary, names, spec.id === lastId);
    (columns[at] ??= []).push({
      id: spec.id,
      name: spec.name,
      facts: factsOf(spec, summary, design.stages[0]?.id === spec.id),
      rows,
      x: at * (FLOW.node + FLOW.gap),
      y: 0,
      height: FLOW.head + rows.length * FLOW.row + 10,
    });
  }

  const heightOf = (nodes: FlowNode[]) =>
    nodes.reduce((sum, n) => sum + n.height, 0) + FLOW.stack * (nodes.length - 1);
  const tallest = Math.max(0, ...columns.map(heightOf));
  let lanes = 0;
  const edges: FlowEdge[] = columns.flat().flatMap((n) =>
    n.rows.flatMap((r, row) => {
      if (r.to === null) return [];
      const skips = (column.get(r.to) ?? 0) - (column.get(n.id) ?? 0) > 1;
      return [{ from: n.id, row, to: r.to, over: skips ? 2 + FLOW.lane * lanes++ : null }];
    }),
  );
  const top = lanes * FLOW.lane;
  for (const nodes of columns) {
    let y = top + (tallest - heightOf(nodes)) / 2;
    for (const node of nodes) {
      node.y = y;
      y += node.height + FLOW.stack;
    }
  }
  return {
    nodes: columns.flat(),
    edges,
    width: columns.length * (FLOW.node + FLOW.gap) - FLOW.gap,
    height: top + tallest,
    matches: [...summaries.values()].reduce((sum, s) => sum + s.matches, 0),
  };
}

function factsOf(spec: StageSpec, summary: StageSummary, first: boolean): string[] {
  const teams = `${summary.entrants} teams`;
  const sizes = [...new Set(summary.groupSizes)];
  const grouped = summary.groupSizes.length > 1;
  const size = sizes.length > 1 ? `${sizes.at(-1)} or ${sizes[0]}` : `${sizes[0]}`;
  const seeds = spec.entries.find((e) => e.from === "SEEDS");
  const starts =
    !first && seeds
      ? seeds.last === null
        ? `, seeds from ${seeds.first} start here`
        : `, seeds ${seeds.first} to ${seeds.last} start here`
      : "";
  const how: string[] = [];
  if (spec.kind === "LEAGUE" && spec.legs > 1)
    how.push(spec.legs === 2 ? "home and away" : `everyone meets ${spec.legs} times`);
  if (spec.kind === "SWISS") how.push(`${spec.rounds} rounds`);
  if (spec.kind === "DOUBLE_ELIM") how.push("out after two defeats");
  if (spec.tie.type !== "SINGLE") how.push(tieText(spec.tie));
  if (how.length === 0) how.push(`${summary.matches} match${summary.matches === 1 ? "" : "es"}`);
  const text = how.join(", ");
  return [
    (grouped ? `${summary.groupSizes.length} groups of ${size}` : teams) + starts,
    text.charAt(0).toUpperCase() + text.slice(1),
  ];
}

function rowsOf(
  spec: StageSpec,
  summary: StageSummary,
  names: Map<string, string>,
  last: boolean,
): FlowRow[] {
  const grouped = summary.groupSizes.length > 1;
  const rows: FlowRow[] = [];
  for (const exit of summary.exits) {
    const range = { first: exit.first, last: exit.last, places: placesText(exit.first, exit.last) };
    if (exit.to !== null) {
      const name = names.get(exit.to) ?? "";
      const text = exit.best === null ? name : `best ${exit.best} to ${name}`;
      rows.push({ ...range, text, to: exit.to, tone: "THROUGH" });
    } else if (last && exit.first === 1) {
      rows.push({ first: 1, last: 1, places: "1st", text: "Champion", to: null, tone: "WINNER" });
      if (exit.last > 1 && spec.zones.length === 0)
        rows.push({
          first: 2,
          last: exit.last,
          places: placesText(2, exit.last),
          text: "Final places",
          to: null,
          tone: "OUT",
        });
    } else if (spec.zones.length === 0) {
      rows.push({
        ...range,
        text: exit.first === 1 ? "Stage winner" : grouped || summary.exits.length > 1 ? "Out" : "",
        to: null,
        tone: "OUT",
      });
    }
  }
  for (const zone of spec.zones) {
    rows.push({
      first: zone.first,
      last: zone.last,
      places: placesText(zone.first, zone.last),
      text: zone.name,
      to: null,
      tone: zone.tone === "UP" ? "THROUGH" : "ZONE_DOWN",
    });
  }
  return rows;
}

function placesText(first: number, last: number): string {
  return first === last ? ordinal(first) : `${first} to ${last}`;
}
