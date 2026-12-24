"use client";

import { useState } from "react";
import { Chips } from "@/components/ui/chips";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import { roundsOf, specOf, stageTitle, type MatchInfo } from "@/lib/view-model";
import { MatchCard } from "./match-card";

const SHOW = [
  { id: "all", label: "All" },
  { id: "open", label: "To play" },
  { id: "done", label: "Results" },
] as const;
type Show = (typeof SHOW)[number]["id"];
const TEST: Record<Show, (m: PublicMatch) => boolean> = {
  all: () => true,
  open: (m) => m.status !== "FINISHED",
  done: (m) => m.status === "FINISHED",
};

/** Matches grouped by stage and round. Headings never skip a level. */
export function FixturesList({ view, index }: { view: PublicView; index: Map<string, MatchInfo> }) {
  const [show, setShow] = useState<Show>("all");
  if (view.stages.length === 0) {
    return (
      <p className="text-sm text-muted">
        Fixtures appear once the organizer starts the tournament.
      </p>
    );
  }
  const stages = view.stages
    .map((stage) => ({
      stage,
      rounds: roundsOf(view, stage)
        .map((r) => ({ ...r, matches: r.matches.filter(TEST[show]) }))
        .filter((r) => r.matches.length > 0),
    }))
    .filter(({ rounds }) => rounds.length > 0);
  const multiStage = view.stages.length > 1;
  return (
    <div className="space-y-8">
      <Chips label="Which matches" options={SHOW} value={show} onChange={setShow} />
      {stages.length === 0 && <p className="text-sm text-muted">No matches here yet.</p>}
      {stages.map(({ stage, rounds }) => (
        <section key={stage.id} aria-label={stageTitle(stage, specOf(view, stage))}>
          {multiStage && (
            <h2 className="font-display mb-4 text-xl font-bold">
              {stageTitle(stage, specOf(view, stage))}
            </h2>
          )}
          <div key={show} className="stagger space-y-7">
            {rounds.map((round) => (
              <div key={round.key}>
                <RoundHeading level={multiStage ? 3 : 2}>{round.title}</RoundHeading>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {round.matches.map((match) => (
                    <li key={match.id}>
                      <MatchCard view={view} index={index} match={match} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function RoundHeading({ level, children }: { level: 2 | 3; children: string }) {
  const Tag = level === 2 ? "h2" : "h3";
  return (
    <Tag className="mb-3 flex items-center gap-4 text-sm font-bold after:h-px after:flex-1 after:bg-line">
      {children}
    </Tag>
  );
}
