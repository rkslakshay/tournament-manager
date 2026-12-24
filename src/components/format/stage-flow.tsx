import type { CSSProperties } from "react";
import { FormatMark } from "@/components/format/format-mark";
import type { Design, StageKind } from "@/engine/design";
import { FLOW, stageFlow, type FlowEdge, type FlowNode, type FlowRow } from "@/lib/stage-flow";
import type { Format } from "@/lib/tournament-config";

interface Props {
  design: Design;
  teams: number;
  /** For the designer: boxes become buttons that choose a stage to edit. */
  selected?: string | null;
  /** Stages with something to fix. */
  wrong?: ReadonlySet<string | null>;
  onSelect?: (id: string) => void;
}

const MARKS: Record<FlowRow["tone"], string> = {
  WINNER: "bg-gold",
  THROUGH: "bg-gold",
  ZONE_DOWN: "bg-danger",
  OUT: "bg-line-strong",
};

/**
 * The way through a tournament: a box per stage with its finishing places, and gold lines from
 * the places that go on to the stage they reach.
 */
export function StageFlow({ design, teams, selected = null, wrong, onSelect }: Props) {
  const flow = stageFlow(design, teams);
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));
  return (
    <div
      className="overflow-x-auto py-1"
      tabIndex={0}
      role="group"
      aria-label="Stages and who goes through, scroll sideways for later stages"
    >
      <div className="relative" style={{ width: flow.width + 4, height: flow.height + 4 }}>
        <svg
          aria-hidden
          width={flow.width + 4}
          height={flow.height + 4}
          className="absolute inset-0 text-gold"
        >
          {flow.edges.map((edge, i) => {
            return (
              <path
                key={`${edge.from}-${edge.row}-${edge.to}`}
                d={edgePath(edge, byId)}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinejoin="round"
                pathLength={1}
                className="animate-draw"
                style={{ "--i": 3 + i * 2 } as CSSProperties}
              />
            );
          })}
        </svg>
        {flow.nodes.map((node) => {
          const box = `absolute block animate-pop overflow-hidden rounded-card border bg-surface text-left text-fg shadow-card transition-[border-color,box-shadow,left,top,height] duration-500 ${
            selected === node.id
              ? "border-gold ring-2 ring-gold"
              : wrong?.has(node.id)
                ? "border-danger"
                : "border-line-strong"
          }`;
          const style = {
            left: node.x + 1,
            top: node.y + 1,
            width: FLOW.node,
            height: node.height,
            "--i": Math.round((node.x / (FLOW.node + FLOW.gap)) * 5),
          } as CSSProperties;
          const content = (
            <>
              <span className="block px-3 pt-2.5" style={{ height: FLOW.head }}>
                <span className="flex items-baseline justify-between gap-2 font-bold">
                  <span title={node.name} className="truncate">
                    {node.name}
                  </span>
                  {wrong?.has(node.id) && <span className="shrink-0 text-xs text-danger">Fix</span>}
                </span>
                {node.facts.map((fact) => (
                  <span
                    key={fact}
                    title={fact}
                    className="block truncate text-xs leading-[18px] text-soft"
                  >
                    {fact}
                  </span>
                ))}
              </span>
              {node.rows.map((row) => (
                <span
                  key={row.places + row.text}
                  className="flex items-center gap-2 border-t border-line px-3 text-xs"
                  style={{ height: FLOW.row }}
                >
                  <span
                    aria-hidden
                    className={`h-2 w-2 shrink-0 rounded-[2px] ${MARKS[row.tone]}`}
                  />
                  <span className="w-12 shrink-0 tabular-nums text-soft">{row.places}</span>
                  <span
                    title={row.text}
                    className={`truncate ${row.tone === "OUT" ? "" : "font-semibold"}`}
                  >
                    {row.text}
                  </span>
                </span>
              ))}
            </>
          );
          return onSelect ? (
            <button
              key={node.id}
              type="button"
              aria-pressed={selected === node.id}
              onClick={() => onSelect(node.id)}
              className={`${box} hover:border-gold`}
              style={style}
            >
              {content}
            </button>
          ) : (
            <div key={node.id} className={box} style={style}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function edgePath({ from, row, to, over }: FlowEdge, byId: Map<string, FlowNode>): string {
  const a = byId.get(from);
  const b = byId.get(to);
  if (!a || !b) return "";
  const y1 = a.y + FLOW.head + row * FLOW.row + FLOW.row / 2;
  const y2 = b.y + FLOW.head / 2;
  const mid = b.x - FLOW.gap / 2;
  const turn = a.x + FLOW.node + FLOW.gap / 2 - 8;
  const detour = over === null ? "" : `H ${turn} V ${over}`;
  return `M ${a.x + FLOW.node} ${y1} ${detour} H ${mid} V ${y2} H ${b.x - 1}`;
}

const STAGE_MARKS: Record<StageKind, Format> = {
  LEAGUE: "ROUND_ROBIN",
  SWISS: "SWISS",
  KNOCKOUT: "SINGLE_ELIM",
  DOUBLE_ELIM: "DOUBLE_ELIM",
};

/**
 * The same diagram as a small picture without words, to tell shapes apart at a glance: each box
 * shows what kind of stage it is, once for every group (three at most).
 */
export function FlowSketch({ design, teams }: Pick<Props, "design" | "teams">) {
  const flow = stageFlow(design, teams);
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));
  // Never drawn larger than a picture of three columns, so all boxes have about the same size.
  const width = Math.max(flow.width, 3 * FLOW.node + 2 * FLOW.gap);
  return (
    <svg
      aria-hidden
      viewBox={`${(flow.width - width) / 2 - 4} -4 ${width + 8} ${flow.height + 8}`}
      className="h-full w-full"
    >
      {flow.edges.map((edge) => (
        <path
          key={`${edge.from}-${edge.row}-${edge.to}`}
          d={edgePath(edge, byId)}
          fill="none"
          className="stroke-gold"
          strokeWidth={5}
        />
      ))}
      {design.stages.map((stage) => {
        const n = byId.get(stage.id);
        if (!n) return null;
        const marks = Math.min(3, stage.kind === "LEAGUE" ? stage.groups : 1);
        const size = marks === 1 ? 110 : 160 / marks;
        return (
          <g key={n.id}>
            <rect
              x={n.x}
              y={n.y}
              width={FLOW.node}
              height={n.height}
              rx={16}
              className="fill-surface stroke-line-strong"
              strokeWidth={4}
            />
            {Array.from({ length: marks }, (_, i) => (
              <svg
                key={i}
                x={n.x + FLOW.node / 2 + (i - marks / 2) * (size + 8) + 4}
                y={n.y}
                width={size}
                height={n.height}
                className="text-soft"
              >
                <FormatMark format={STAGE_MARKS[stage.kind]} className="h-full! w-full!" />
              </svg>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
