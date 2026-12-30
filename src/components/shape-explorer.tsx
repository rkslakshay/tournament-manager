"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { StageFlow } from "@/components/format/stage-flow";
import { buttonClass } from "@/components/ui/button";
import { useEarlyChange } from "@/components/use-early-change";
import { DESIGN_TEMPLATES, designFromTemplate } from "@/lib/design-templates";
import { stageFlow } from "@/lib/stage-flow";

/** Shapes that show the range, under a name most visitors know. */
const SHOWN = [
  ["page-playoffs", "IPL-style play-offs"],
  ["groups-best-thirds", "World Cup-style groups"],
  ["swiss-knockout", "Esports Swiss"],
  ["split-league", "Split league"],
  ["cup-and-plate", "Cup and plate"],
] as const;
const MOST_TEAMS = 48;

/** The front page's demonstration: pick a shape and a number of teams, and the engine draws it. */
export function ShapeExplorer() {
  const [id, setId] = useState<string>(SHOWN[0][0]);
  const [teams, setTeams] = useState(10);
  const template = DESIGN_TEMPLATES.find((t) => t.id === id) ?? DESIGN_TEMPLATES[0]!;
  const count = Math.max(teams, template.minTeams);
  const design = designFromTemplate(template.id, count);
  const { matches } = stageFlow(design, count);
  const slider = {
    value: count,
    onChange: (e: ChangeEvent<HTMLInputElement>) => setTeams(e.target.valueAsNumber),
  };
  const sliderRef = useEarlyChange<HTMLInputElement>(slider);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div role="group" aria-label="Example shapes" className="flex flex-wrap gap-2">
          {SHOWN.map(([shape, label]) => (
            <button
              key={shape}
              type="button"
              aria-pressed={shape === id}
              onClick={() => setId(shape)}
              className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition active:scale-[0.97] ${
                shape === id
                  ? "border-gold bg-gold text-navy"
                  : "border-line-strong text-soft hover:border-fg hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-4 text-sm text-fg">
          <span className="w-20 font-semibold tabular-nums">{count} teams</span>
          <input
            type="range"
            min={template.minTeams}
            max={MOST_TEAMS}
            ref={sliderRef}
            {...slider}
            aria-valuetext={`${count} teams`}
            className="h-10 w-48 text-base accent-gold"
          />
        </label>
      </div>
      <div key={id} className="mt-8 min-h-80 animate-fade">
        <StageFlow design={design} teams={count} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm text-soft" aria-live="polite">
          {template.description} {matches} matches in all.
        </p>
        <Link href={`/new?template=${template.id}`} className={buttonClass("gold")}>
          Use this shape
        </Link>
      </div>
    </div>
  );
}
