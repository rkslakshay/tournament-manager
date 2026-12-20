"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StageFlow } from "@/components/format/stage-flow";
import { useCompetitions } from "@/components/use-competitions";
import type { Design } from "@/engine/design";
import { asDesign } from "@/lib/design-edit";
import { refit } from "@/lib/design-templates";
import { planStages } from "@/lib/plan-stages";
import type { PublicView } from "@/lib/public-view";
import { MIN_TEAMS } from "@/lib/tournament-config";
import {
  configOf,
  indexMatches,
  isAutoDecided,
  slotText,
  specOf,
  stageTitle,
  teamNamer,
} from "@/lib/view-model";
import type { AdminActions } from "./admin-app";

/** Matches or teams listed per stage. */
const SHOWN = 8;

type Preview =
  | {
      ok: true;
      stages: Array<{ title: string; matches: number; rounds: number; lines: string[] }>;
    }
  | { ok: false; error: string };

/**
 * Preview of the fixtures the current teams would produce, generated in the browser with the
 * same pure code the server uses, and the Start button.
 */
export function StartPanel({ view, actions }: { view: PublicView; actions: AdminActions }) {
  const [confirming, setConfirming] = useState(false);
  const preview = useMemo(() => buildPreview(view), [view]);
  const design = useMemo(() => asDesign(configOf(view), view.teams.length), [view]);
  const drawn = design.stages.some((s) => s.draw === "RANDOM" || s.draw === "POTS");
  const enoughTeams = view.teams.length >= MIN_TEAMS;
  const { basis } = view.tournament;
  const competitions = useCompetitions(basis !== null);
  const fitted = useMemo(() => {
    const { custom } = view.tournament.rules;
    if (!custom) return null;
    return basis && competitions
      ? competitions.refitCompetition(basis.competition, custom, view.teams.length)
      : refit(custom, view.teams.length);
  }, [view, basis, competitions]);

  async function fit(custom: Design) {
    const config = { ...configOf(view), custom };
    await actions.run(
      () => actions.api("format", { method: "PUT", body: { config } }),
      `Format fitted to ${view.teams.length} teams`,
    );
  }

  async function start() {
    setConfirming(false);
    await actions.run(
      () => actions.api("start", { method: "POST" }),
      "Tournament started. Fixtures are live.",
    );
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Fixtures preview</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Updates as you add or reorder teams.
          </p>
        </div>
        <Button
          onClick={() => setConfirming(true)}
          disabled={!enoughTeams || !preview.ok || actions.busy}
        >
          Start tournament
        </Button>
      </div>

      {enoughTeams && fitted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-300 p-3 text-sm dark:border-slate-700">
          <p>The format was made for another number of teams.</p>
          <Button variant="secondary" size="sm" disabled={actions.busy} onClick={() => fit(fitted)}>
            Fit it to {view.teams.length} teams
          </Button>
        </div>
      )}

      {!enoughTeams ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Add at least {MIN_TEAMS} teams to see the fixtures.
        </p>
      ) : !preview.ok ? (
        <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
          {preview.error}
        </p>
      ) : (
        <>
          <StageFlow design={design} teams={view.teams.length} />
          {drawn && (
            <p className="text-sm font-medium">
              The draw is made when you start. The pairings below are only an example.
            </p>
          )}
          <div className="grid gap-x-8 gap-y-5 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800">
            {preview.stages.map((stage) => (
              <div key={stage.title}>
                <h3 className="font-medium">{stage.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {stage.matches === 0
                    ? "Paired round by round, from the results"
                    : `${counted(stage.matches, "match", "matches")} over ${counted(stage.rounds, "round", "rounds")}`}
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {stage.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirming}
        title="Start the tournament?"
        confirmLabel="Start"
        onConfirm={start}
        onCancel={() => setConfirming(false)}
      >
        Fixtures will be generated and the team list will be locked. Teams cannot be added or put in
        another order afterwards. A team that leaves later can be withdrawn.
      </ConfirmDialog>
    </Card>
  );
}

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function buildPreview(view: PublicView): Preview {
  if (view.teams.length < MIN_TEAMS) return { ok: true, stages: [] };
  try {
    const plan = planStages(configOf(view), view.teams, "preview-");
    const preview: PublicView = {
      ...view,
      stages: plan.stages.map((stage) => ({
        ...stage,
        specId: stage.specId ?? null,
        standings: null,
        overall: null,
        matches: stage.matches.map((m) => ({
          ...m,
          decidedBy: null,
          rule: { type: "SINGLE" },
          games: null,
          details: null,
          scheduledAt: null,
          venueId: null,
          version: 0,
        })),
      })),
    };
    const index = indexMatches(preview);
    const name = teamNamer(view);
    return {
      ok: true,
      stages: preview.stages.map((stage) => {
        const members = new Set(stage.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
        const lines =
          stage.type === "GROUP"
            ? [...members].filter((id) => id !== null).map((id) => name(id))
            : stage.matches
                .filter(
                  (m) => m.round === 1 && m.bracket !== "LOSERS" && m.bracket !== "GRAND_FINAL",
                )
                .map(
                  (m) =>
                    `${slotText(preview, index, m, "home")} vs ${slotText(preview, index, m, "away")}`,
                );
        const rest = lines.length - SHOWN;
        return {
          title: stageTitle(stage, specOf(view, stage)),
          matches: stage.matches.filter((m) => !isAutoDecided(m)).length,
          rounds: new Set(stage.matches.map((m) => `${m.bracket}-${m.round}`)).size,
          lines: rest > 0 ? [...lines.slice(0, SHOWN), `and ${rest} more`] : lines,
        };
      }),
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "These settings cannot produce fixtures.",
    };
  }
}
