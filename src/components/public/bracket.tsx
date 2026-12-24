import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import type { BracketSide } from "@/engine/types";
import { layoutBracket } from "@/lib/bracket-layout";
import type { PublicMatch, PublicStage, PublicView } from "@/lib/public-view";
import type { MatchInfo } from "@/lib/view-model";
import { usePhone } from "@/components/use-phone";
import { MatchCard } from "./match-card";
import { PhoneBracket } from "./phone-bracket";

const CARD_WIDTH = 224;
const CARD_HEIGHT = 94;
const ROW_HEIGHT = 112;
const COLUMN_GAP = 48;
const HEADER = 52;
/** Smaller than this, names cannot be read. */
const MIN_ZOOM = 0.4;

const SECTION_TITLES: Record<string, string> = {
  WINNERS: "Winners bracket",
  LOSERS: "Losers bracket",
  GRAND_FINAL: "Grand final",
};

interface Props {
  view: PublicView;
  index: Map<string, MatchInfo>;
  stage: PublicStage;
}

/**
 * Visual knockout tree: one column per round. The line from a match turns gold once its winner
 * has gone through, and pointing at a team shows its way. Phones show a round at a time instead.
 */
export function Bracket({ view, index, stage }: Props) {
  const phone = usePhone();
  const sides: Array<BracketSide | null> =
    stage.type === "DOUBLE_ELIM" ? ["WINNERS", "LOSERS", "GRAND_FINAL"] : [null];
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [team, setTeam] = useState<string | null>(null);
  if (phone) return <PhoneBracket view={view} index={index} stage={stage} />;

  const parts = sides
    .map((side) => {
      const matches = stage.matches.filter((m) => m.bracket === side);
      return { side, matches, layout: layoutOf(matches) };
    })
    .filter(({ matches }) => matches.length > 0);
  const widest = Math.max(...parts.map(({ layout }) => widthOf(layout.columns)));
  const resize = (to: number) => setZoom(Math.min(1.2, Math.max(MIN_ZOOM, to)));
  const point = (event: PointerEvent) =>
    setTeam((event.target as Element).closest<HTMLElement>("[data-team]")?.dataset.team ?? null);
  return (
    <div ref={box} onPointerOver={point} onPointerLeave={() => setTeam(null)}>
      <div
        role="group"
        aria-label="Bracket size"
        className="mb-4 flex w-fit items-center rounded-control border border-line bg-surface shadow-card"
      >
        <SizeButton label="Zoom out" onClick={() => resize(zoom - 0.15)}>
          <Icon name="minus" className="size-4" />
        </SizeButton>
        <SizeButton
          label="Fit the whole width"
          onClick={() => resize(Math.min(1, (box.current?.clientWidth ?? widest) / widest))}
        >
          Fit
        </SizeButton>
        <SizeButton
          label={`${Math.round(zoom * 100)}%, back to full size`}
          onClick={() => resize(1)}
        >
          <span className="font-score">{Math.round(zoom * 100)}%</span>
        </SizeButton>
        <SizeButton label="Zoom in" onClick={() => resize(zoom + 0.15)}>
          <Icon name="plus" className="size-4" />
        </SizeButton>
      </div>
      <div className="space-y-8">
        {parts.map(({ side, matches, layout }) => (
          <section key={side ?? "main"} aria-label={side ? SECTION_TITLES[side] : "Bracket"}>
            {side && (
              <h2 className="font-display mb-3 text-xl font-bold">{SECTION_TITLES[side]}</h2>
            )}
            <BracketSection
              view={view}
              index={index}
              matches={matches}
              layout={layout}
              zoom={zoom}
              team={team}
            />
          </section>
        ))}
      </div>
    </div>
  );
}

const widthOf = (columns: number) => columns * CARD_WIDTH + (columns - 1) * COLUMN_GAP;

function layoutOf(matches: PublicMatch[]) {
  const ids = new Set(matches.map((m) => m.id));
  return layoutBracket(
    matches.map((m) => ({
      id: m.id,
      round: m.round,
      position: m.position,
      feeders: [m.homeSource, m.awaySource].flatMap((s) =>
        s?.type === "winner" && ids.has(s.matchId) ? [s.matchId] : [],
      ),
    })),
  );
}

function BracketSection({
  view,
  index,
  matches,
  layout,
  zoom,
  team,
}: {
  view: PublicView;
  index: Map<string, MatchInfo>;
  matches: PublicMatch[];
  layout: ReturnType<typeof layoutOf>;
  zoom: number;
  /** Whose way through the bracket is shown. */
  team: string | null;
}) {
  const byId = new Map(matches.map((m) => [m.id, m]));
  const placed = new Map(layout.nodes.map((n) => [n.id, n]));
  const width = widthOf(layout.columns);
  const height = layout.rows * ROW_HEIGHT + HEADER;
  const x = (column: number) => column * (CARD_WIDTH + COLUMN_GAP);
  const cy = (y: number) => HEADER + y * ROW_HEIGHT;
  const rounds = [...new Set(layout.nodes.map((n) => n.column))];
  /** Decided before the page was opened. What comes later is shown the moment it happens. */
  const [known] = useState(() => new Set(matches.filter((m) => m.winnerTeamId).map((m) => m.id)));

  return (
    <div
      className="overflow-x-auto pb-3"
      tabIndex={0}
      aria-label="Bracket, scroll sideways for later rounds"
    >
      <div className="relative" style={{ width, height, zoom }}>
        <svg aria-hidden width={width} height={height} className="absolute inset-0">
          {layout.edges.map(({ from, to }) => {
            const a = placed.get(from);
            const b = placed.get(to);
            if (!a || !b) return null;
            const x1 = x(a.column) + CARD_WIDTH;
            const x2 = x(b.column);
            const mid = (x1 + x2) / 2;
            const path = `M ${x1} ${cy(a.y)} H ${mid} V ${cy(b.y)} H ${x2}`;
            const winner = byId.get(from)?.winnerTeamId;
            return (
              <g key={`${from}-${to}`} fill="none" strokeLinejoin="round">
                <path d={path} className="stroke-line-strong" strokeWidth={2} />
                {/* Drawn over the plain line the moment somebody goes through. */}
                {winner && !known.has(from) && (
                  <circle
                    r={6}
                    className="animate-comet fill-gold-bright opacity-0"
                    style={{ offsetPath: `path("${path}")` }}
                  />
                )}
                {winner && (
                  <path
                    d={path}
                    pathLength={1}
                    className="animate-draw stroke-gold transition-[stroke-width]"
                    strokeWidth={winner === team ? 4 : 2}
                    style={{ "--i": known.has(from) ? a.column * 5 + 4 : 0 } as CSSProperties}
                  />
                )}
              </g>
            );
          })}
        </svg>
        {rounds.map((column) => {
          const first = layout.nodes.find((n) => n.column === column);
          const title = first ? index.get(first.id)?.roundName : "";
          return (
            <div
              key={`h-${column}`}
              className="absolute top-0 animate-rise truncate rounded-control bg-sunken px-3 py-1.5 text-center text-sm font-bold"
              style={{ left: x(column), width: CARD_WIDTH, "--i": column * 5 } as CSSProperties}
            >
              {title}
            </div>
          );
        })}
        {layout.nodes.map((node) => (
          <div
            key={node.id}
            className="absolute animate-pop"
            style={
              {
                left: x(node.column),
                top: cy(node.y) - CARD_HEIGHT / 2,
                width: CARD_WIDTH,
                height: CARD_HEIGHT,
                "--i": node.column * 5,
              } as CSSProperties
            }
          >
            <MatchCard
              view={view}
              index={index}
              match={byId.get(node.id) as PublicMatch}
              compact
              final={isFinal(index.get(node.id))}
              highlight={team}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

const isFinal = (info: MatchInfo | undefined) =>
  /^(Grand final|Final)$/.test(info?.roundName ?? "") && info?.match.position === 1;

function SizeButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-10 min-w-10 items-center justify-center px-2.5 text-sm font-semibold text-soft transition-colors first:rounded-l-control last:rounded-r-control not-last:border-r not-last:border-line hover:bg-sunken hover:text-fg"
    >
      {children}
    </button>
  );
}
