import type { CSSProperties } from "react";
import type { Design } from "@/engine/design";
import { FLOW, stageFlow, type FlowRow } from "@/lib/stage-flow";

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
          {flow.edges.map(({ from, row, to, over }, i) => {
            const a = byId.get(from);
            const b = byId.get(to);
            if (!a || !b) return null;
            const y1 = a.y + FLOW.head + row * FLOW.row + FLOW.row / 2;
            const y2 = b.y + FLOW.head / 2;
            const mid = b.x - FLOW.gap / 2;
            const turn = a.x + FLOW.node + FLOW.gap / 2 - 8;
            const detour = over === null ? "" : `H ${turn} V ${over}`;
            return (
              <path
                key={`${from}-${row}-${to}`}
                d={`M ${a.x + FLOW.node} ${y1} ${detour} H ${mid} V ${y2} H ${b.x - 1}`}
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
          const box = `absolute block overflow-hidden rounded-card border bg-surface text-left text-fg shadow-card transition-[border-color,box-shadow] ${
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
          };
          const content = (
            <>
              <span className="block px-3 pt-2.5" style={{ height: FLOW.head }}>
                <span className="flex items-baseline justify-between gap-2 font-bold">
                  <span className="truncate">{node.name}</span>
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
                  <span className={`truncate ${row.tone === "OUT" ? "" : "font-semibold"}`}>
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
