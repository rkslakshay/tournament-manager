"use client";

import Link from "next/link";
import { useState } from "react";
import { StageFlow } from "@/components/format/stage-flow";
import { buttonClass } from "@/components/ui/button";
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
              className={`min-h-10 rounded-md border px-3.5 text-sm font-semibold transition-colors ${
                shape === id
                  ? "border-white bg-white text-slate-950"
                  : "border-slate-600 text-slate-200 hover:border-slate-300 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-4 text-sm text-slate-200">
          <span className="w-20 font-semibold tabular-nums">{count} teams</span>
          <input
            type="range"
            min={template.minTeams}
            max={MOST_TEAMS}
            value={count}
            onChange={(e) => setTeams(e.target.valueAsNumber)}
            aria-valuetext={`${count} teams`}
            className="h-10 w-48 text-base accent-gold-500"
          />
        </label>
      </div>
      <div className="mt-6 min-h-80">
        <StageFlow design={design} teams={count} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-sm text-slate-300" aria-live="polite">
          {template.description} {matches} matches in all.
        </p>
        <Link href={`/new?template=${template.id}`} className={buttonClass("inverse")}>
          Use this shape
        </Link>
      </div>
    </div>
  );
}
