"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApiError } from "@/lib/api-client";
import type { PublicMatch, PublicView } from "@/lib/public-view";
import {
  indexMatches,
  isAutoDecided,
  roundsOf,
  slotText,
  specOf,
  stageTitle,
  withOptimisticResult,
  type MatchInfo,
} from "@/lib/view-model";
import { sportProfile } from "@/lib/sports";
import type { AdminActions } from "./admin-app";
import { ResultRow, type ResultEntry } from "./result-row";

/** What the organizer is saving for a match. */
export type Submission =
  ({ kind: "result" } & ResultEntry) | { kind: "forfeit"; teamId: string } | { kind: "clear" };

interface PendingEdit {
  match: PublicMatch;
  submission: Submission;
  invalidated: string[];
}

type Filter = "open" | "done" | "all";
const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: "open", label: "To play" },
  { id: "done", label: "Finished" },
  { id: "all", label: "All" },
];
const FILTER_TEST: Record<Filter, (m: PublicMatch) => boolean> = {
  open: (m) => m.status !== "FINISHED",
  // Byes have no result to look up or correct.
  done: (m) => m.status === "FINISHED" && !isAutoDecided(m),
  all: () => true,
};

/** Inline result entry for every match, with confirmation when an edit resets later results. */
export function ResultsPanel({ view, actions }: { view: PublicView; actions: AdminActions }) {
  const index = useMemo(() => indexMatches(view), [view]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingEdit | null>(null);
  const [forfeiting, setForfeiting] = useState<{ match: PublicMatch; teamId: string } | null>(null);

  const [clearing, setClearing] = useState<PublicMatch | null>(null);
  // Matches still to play come first; once everything is played, show it all.
  const [picked, setPicked] = useState<Filter | null>(null);
  const sport = sportProfile(view.tournament.sport);
  const shootout = sport.shootout ?? "Penalties";
  const matches = view.stages.flatMap((s) => s.matches);
  const count = (f: Filter) => matches.filter(FILTER_TEST[f]).length;
  const filter = picked ?? (count("open") > 0 ? "open" : "all");
  const stages = view.stages
    .map((stage) => ({
      stage,
      rounds: roundsOf(view, stage)
        .map((r) => ({ ...r, matches: r.matches.filter(FILTER_TEST[filter]) }))
        .filter((r) => r.matches.length > 0),
    }))
    .filter(({ rounds }) => rounds.length > 0);

  /** "Lions 2–1 Sharks", plus anything needed to enter the same result again. */
  const scoreLine = (m: PublicMatch) => {
    const [home, away] = [slotText(view, index, m, "home"), slotText(view, index, m, "away")];
    if (m.homeScore === null) return `${home} vs ${away}`;
    const winner = m.winnerTeamId === m.homeTeamId ? home : away;
    const how =
      m.decidedBy === "PENALTIES"
        ? ` (${winner} won ${shootout === "Penalties" ? "on penalties" : `the ${shootout.toLowerCase()}`})`
        : m.decidedBy === "EXTRA_TIME"
          ? ` (after ${(sport.extraTime ?? "extra time").toLowerCase()})`
          : m.decidedBy === "WALKOVER"
            ? ` (${winner} won by walkover)`
            : "";
    return `${home} ${m.homeScore}–${m.awayScore} ${away}${how}`;
  };

  async function toggleLive(match: PublicMatch) {
    const live = match.status === "LIVE";
    await actions.run(
      () =>
        actions.api(`matches/${match.id}/status`, {
          method: "PUT",
          body: { status: live ? "SCHEDULED" : "LIVE", expectedVersion: match.version },
        }),
      live ? "Match is no longer live" : "Match is live",
    );
  }

  async function save(match: PublicMatch, submission: Submission, confirmReset = false) {
    const before = view;
    setSavingId(match.id);
    if (submission.kind === "result" && submission.homeScore !== undefined) {
      actions.setView(
        withOptimisticResult(
          view,
          match.id,
          submission.homeScore,
          submission.awayScore,
          submission.winnerTeamId,
        ),
      );
    }
    const { kind, ...fields } = submission;
    try {
      const res = await actions.api<{ view: PublicView; resetMatchIds: string[] }>(
        `matches/${match.id}/${kind}`,
        {
          method: kind === "clear" ? "POST" : "PUT",
          body: {
            ...fields,
            expectedVersion: match.version,
            confirmReset: confirmReset || undefined,
          },
        },
      );
      actions.setView(res.view);
      const reset = res.resetMatchIds.length;
      const also = reset > 0 ? `. ${reset} later result(s) were reset.` : "";
      if (kind === "clear") {
        actions.notify(
          `Cleared ${scoreLine(match)}. To undo, enter it again${also || "."}`,
          "keep",
        );
      } else {
        actions.notify(`${kind === "forfeit" ? "Walkover recorded" : "Result saved"}${also}`);
      }
    } catch (error) {
      actions.setView(before);
      if (error instanceof ApiError && error.code === "CONFIRMATION_REQUIRED") {
        const details = error.details as { invalidated?: Array<{ id: string }> } | undefined;
        setPending({
          match,
          submission,
          invalidated: (details?.invalidated ?? []).map((m) => m.id),
        });
      } else if (error instanceof ApiError && error.code === "VERSION_CONFLICT") {
        actions.notify(error.message, "error");
        await actions.refresh();
      } else {
        actions.notify(
          error instanceof ApiError ? error.message : "Could not save the result.",
          "error",
        );
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Show matches" className="flex gap-1">
          {FILTERS.map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={filter === f.id ? "primary" : "secondary"}
              aria-pressed={filter === f.id}
              onClick={() => setPicked(f.id)}
            >
              {f.label} ({count(f.id)})
            </Button>
          ))}
        </div>
        <div className="min-w-48">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {count("done")} of {count("done") + count("open")} matches played
          </p>
          <div aria-hidden className="mt-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-accent-600 transition-[width] duration-300 dark:bg-accent-500"
              style={{ width: `${(100 * count("done")) / (count("done") + count("open") || 1)}%` }}
            />
          </div>
        </div>
      </div>
      {stages.length === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">No matches here yet.</p>
      )}

      {stages.map(({ stage, rounds }) => (
        <Card key={stage.id}>
          <h2 className="text-lg font-semibold">{stageTitle(stage, specOf(view, stage))}</h2>
          <div className="mt-3 space-y-5">
            {rounds.map((round) => (
              <section
                key={round.key}
                aria-label={`${stageTitle(stage, specOf(view, stage))}, ${round.title}`}
              >
                <h3 className="mb-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  {round.title}
                </h3>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {round.matches.map((match) => (
                    <ResultRow
                      key={`${match.id}-${match.version}-${match.status}`}
                      view={view}
                      index={index}
                      info={index.get(match.id) as MatchInfo}
                      stage={stage}
                      saving={savingId === match.id}
                      onSave={(result) => save(match, { kind: "result", ...result })}
                      onForfeit={() => setForfeiting({ match, teamId: match.homeTeamId ?? "" })}
                      onToggleLive={() => toggleLive(match)}
                      onClear={() => setClearing(match)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Card>
      ))}

      <ConfirmDialog
        open={pending !== null}
        title="Reset later results?"
        confirmLabel={pending?.submission.kind === "clear" ? "Clear and reset" : "Save and reset"}
        tone="danger"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const edit = pending as PendingEdit;
          setPending(null);
          void save(edit.match, edit.submission, true);
        }}
      >
        <p>
          This changes who advanced, so these matches were played by the wrong teams and their
          results will be cleared. Note down any you need:
        </p>
        <ul className="mt-2 list-disc pl-5">
          {pending?.invalidated.map((id) => {
            const info = index.get(id);
            return (
              <li key={id}>
                {info
                  ? `${info.roundName === info.label ? info.roundName : `${info.roundName} (${info.label})`}: ${scoreLine(info.match)}`
                  : id}
              </li>
            );
          })}
        </ul>
      </ConfirmDialog>

      <ConfirmDialog
        open={clearing !== null}
        title="Clear this result?"
        confirmLabel="Clear result"
        tone="danger"
        onCancel={() => setClearing(null)}
        onConfirm={() => {
          const match = clearing as PublicMatch;
          setClearing(null);
          void save(match, { kind: "clear" });
        }}
      >
        {clearing && (
          <p>
            {scoreLine(clearing)} will go back to &ldquo;To play&rdquo;, and standings and brackets
            will update.
          </p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={forfeiting !== null}
        title="Record a forfeit"
        confirmLabel="Record walkover"
        tone="danger"
        onCancel={() => setForfeiting(null)}
        onConfirm={() => {
          const choice = forfeiting as { match: PublicMatch; teamId: string };
          setForfeiting(null);
          void save(choice.match, { kind: "forfeit", teamId: choice.teamId });
        }}
      >
        {forfeiting && (
          <fieldset>
            <legend className="mb-2">Which team forfeits? The other team wins by walkover.</legend>
            {[forfeiting.match.homeTeamId, forfeiting.match.awayTeamId].map((teamId) =>
              teamId === null ? null : (
                <label key={teamId} className="flex items-center gap-2 py-1">
                  <input
                    type="radio"
                    name="forfeit-team"
                    checked={forfeiting.teamId === teamId}
                    onChange={() => setForfeiting({ ...forfeiting, teamId })}
                    className="accent-accent-600"
                  />
                  {view.teams.find((t) => t.id === teamId)?.name ?? teamId} forfeits
                </label>
              ),
            )}
          </fieldset>
        )}
      </ConfirmDialog>
    </div>
  );
}
