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

/**
 * A design in plain sentences, one entry per stage: who plays, how, and what happens next. Says
 * the same as the diagram, for people who do not read diagrams or cannot see them.
 *
 * @example
 * stageStory(leagueThenFinal, 8)[0].text;
 * // "8 teams. Everyone plays everyone once. The top 2 go on to Final. The rest are out."
 */
export function stageStory(
  design: Design,
  teamCount: number,
): Array<{ name: string; text: string }> {
  const summaries = new Map(checkDesign(design, teamCount).stages.map((s) => [s.id, s]));
  const names = new Map(design.stages.map((s) => [s.id, s.name]));
  return design.stages.flatMap((spec, i) => {
    const summary = summaries.get(spec.id);
    if (!summary) return [];
    const last = i === design.stages.length - 1;
    const sentences = [...playText(spec, summary), ...nextText(spec, summary, names, last)];
    return [{ name: spec.name, text: sentences.join(" ") }];
  });
}

function playText(spec: StageSpec, { entrants, groupSizes, matches }: StageSummary): string[] {
  const each =
    spec.tie.type === "SINGLE"
      ? []
      : spec.tie.type === "TWO_LEGS"
        ? [
            `Each pair plays twice, once at each home, and the scores are added up${spec.finalTie?.type === "SINGLE" ? ", except in the final" : ""}.`,
          ]
        : [`Each match is a best of ${spec.tie.games}.`];
  switch (spec.kind) {
    case "LEAGUE": {
      const times = times4(spec.legs);
      const names = (spec.groupNames ?? []).slice(0, spec.groups).filter((n) => n !== "");
      const [largest, smallest] = [Math.max(...groupSizes), Math.min(...groupSizes)];
      const size = largest === smallest ? `${largest}` : `${smallest} or ${largest}`;
      const who =
        groupSizes.length > 1
          ? [
              `${entrants} teams in ${groupSizes.length} groups of ${size}.`,
              ...(names.length > 0 ? [`They are called ${listText(names)}.`] : []),
              `Everyone in a group plays everyone else in it ${times}.`,
              ...(spec.crossLegs
                ? [
                    `Teams of different groups meet ${times4(spec.crossLegs)}, and that counts in the tables too.`,
                  ]
                : []),
            ]
          : [
              `${entrants} teams.`,
              `Everyone plays everyone ${times}${spec.extraMeetings ? `, then ${spec.extraMeetings} of them once more` : ""}.`,
            ];
      const kept =
        spec.carryOver === "ALL"
          ? ["All points from before are kept."]
          : spec.carryOver === "HEAD_TO_HEAD"
            ? ["Earlier matches between these teams count too."]
            : [];
      return [...who, ...each, ...kept];
    }
    case "SWISS": {
      const { ending } = spec;
      const rounds = `${spec.rounds} ${spec.rounds === 1 ? "round" : "rounds"}`;
      const length =
        ending?.type === "RECORD"
          ? `until ${ending.wins} ${ending.wins === 1 ? "win" : "wins"} or ${ending.losses} ${ending.losses === 1 ? "loss" : "losses"}`
          : ending
            ? `up to ${rounds}`
            : rounds;
      return [
        `${entrants} teams play ${length}, each time against a team that is doing about as well.`,
        ...each,
        ...(ending?.type === "CLEAR_LEADER"
          ? ["It ends early when nobody can catch the leader any more."]
          : []),
      ];
    }
    case "DOUBLE_ELIM":
      return [`${entrants} teams. A team is out after losing twice.`, ...each];
    case "KNOCKOUT":
      if (matches === 1) return [`${entrants} teams play one match.`, ...each];
      return [
        spec.survivors === 1
          ? `${entrants} teams. The loser of each match is out, until one team is left.`
          : `${entrants} teams. The loser of each match is out, until ${spec.survivors} teams are left.`,
        ...each,
      ];
  }
}

function nextText(
  spec: StageSpec,
  { exits, groupSizes, matches }: StageSummary,
  names: Map<string, string>,
  last: boolean,
): string[] {
  const of = groupSizes.length > 1 ? " of each group" : "";
  const isMatch = matches === 1 && spec.kind !== "LEAGUE";
  const places = (first: number, end: number) => {
    if (first !== end) return `Places ${first} ${end === first + 1 ? "and" : "to"} ${end}`;
    if (isMatch) return first === 1 ? "The winner" : "The loser";
    return `${capital(ordinal(first))} place`;
  };
  const sentences = exits.flatMap((exit) => {
    if (exit.to === null) return [];
    const to = `to ${names.get(exit.to) ?? "a later stage"}.`;
    if (exit.best !== null && exit.last > exit.first)
      return `The best ${exit.best} of all teams from ${ordinal(exit.first)} place down ${exit.best === 1 ? "goes" : "go"} on ${to}`;
    if (exit.best !== null)
      return `The best ${exit.best} of the teams in ${ordinal(exit.first)} place also ${exit.best === 1 ? "goes" : "go"} on ${to}`;
    if (exit.first === exit.last) return `${places(exit.first, exit.last)}${of} goes on ${to}`;
    if (exit.first === 1) return `The top ${exit.last}${of} go on ${to}`;
    return `${places(exit.first, exit.last)}${of} go on ${to}`;
  });
  const zones = spec.zones.map(
    (z) => `${places(z.first, z.last)} ${z.first === z.last ? "is" : "are"} marked ${z.name}.`,
  );
  if (last && groupSizes.length > 1)
    return [...sentences, ...zones, "Every group has its own winner."];
  if (last) return [...sentences, ...zones, "The winner is the champion."];
  const ends = exits.some((e) => e.to === null) && sentences.length > 0;
  return [
    ...sentences,
    ...zones,
    ...(ends
      ? [
          isMatch
            ? exits.some((e) => e.to === null && e.first === 1)
              ? "The winner does not go on."
              : "The loser is out."
            : exits[0]?.to === null
              ? "The rest finish here."
              : "The rest are out.",
        ]
      : []),
  ];
}

const times4 = (n: number) => ["never", "once", "twice", "three times", "four times"][n];
const listText = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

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
  if (spec.kind === "LEAGUE" && spec.groups === 1 && spec.extraMeetings)
    how.push(
      `${spec.extraMeetings} ${spec.extraMeetings === 1 ? "opponent" : "opponents"} once more`,
    );
  if (spec.kind === "LEAGUE" && spec.groups > 1 && spec.crossLegs)
    how.push(`others ${times4(spec.crossLegs)}`);
  if (spec.kind === "SWISS")
    how.push(
      spec.ending?.type === "RECORD"
        ? `until ${spec.ending.wins} won or ${spec.ending.losses} lost`
        : `${spec.ending ? "up to " : ""}${spec.rounds} rounds`,
    );
  if (spec.kind === "DOUBLE_ELIM") how.push("out after two defeats");
  if (spec.tie.type !== "SINGLE") how.push(tieText(spec.tie));
  if (how.length === 0) how.push(`${summary.matches} match${summary.matches === 1 ? "" : "es"}`);
  const text = how.join(", ");
  return [
    (grouped ? `${summary.groupSizes.length} groups of ${size}` : teams) + starts,
    capital(text),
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
      const text = exit.best === null ? name : `best ${exit.best}: ${name}`;
      rows.push({ ...range, text, to: exit.to, tone: "THROUGH" });
    } else if (exit.first === 1 && (last || (!grouped && summary.exits.length === 1))) {
      // The end of the tournament, or of a side stage such as a plate.
      rows.push({
        first: 1,
        last: 1,
        places: "1st",
        text: last ? (grouped ? "Winner of each group" : "Champion") : "Stage winner",
        to: null,
        tone: last ? "WINNER" : "OUT",
      });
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
        text: exit.first === 1 ? "Finish here" : "Out",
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
