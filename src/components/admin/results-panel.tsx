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
import { effectLines } from "@/lib/change-text";
import type { Effects } from "@/lib/changes";
import { Select } from "@/components/ui/field";
import type { AdminActions } from "./admin-app";
import { ResetDialog, resetWarning, type ResetWarning } from "./reset-dialog";
import { ResultRow, type ResultEntry } from "./result-row";

/** What the organizer is saving for a match. */
export type Submission =
  ({ kind: "result" } & ResultEntry) | { kind: "forfeit"; teamId: string } | { kind: "clear" };

interface PendingEdit {
  match: PublicMatch;
  submission: Submission;
  warning: ResetWarning;
}

type Filter = "open" | "done" | "all";
const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: "open", label: "To play" },
  { id: "done", label: "Finished" },
  { id: "all", label: "All" },
];
/** With more rounds than this to a stage, only the first two are open. */
const MANY_ROUNDS = 4;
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
  const [teamId, setTeamId] = useState("");
  const sport = sportProfile(view.tournament.sport);
  const shootout = sport.shootout ?? "Penalties";
  const matches = view.stages
    .flatMap((s) => s.matches)
    .filter((m) => teamId === "" || m.homeTeamId === teamId || m.awayTeamId === teamId);
  const shown = new Set(matches.map((m) => m.id));
  const count = (f: Filter) => matches.filter(FILTER_TEST[f]).length;
  const filter = picked ?? (count("open") > 0 ? "open" : "all");
  const stages = view.stages
    .map((stage) => ({
      stage,
      rounds: roundsOf(view, stage)
        .map((r) => ({
          ...r,
          matches: r.matches.filter((m) => shown.has(m.id) && FILTER_TEST[filter](m)),
        }))
        .filter((r) => r.matches.length > 0),
    }))
    .filter(({ rounds }) => rounds.length > 0);

  /** "Lions 2–1 Sharks", plus anything needed to enter the same result again. */
  const scoreLine = (m: PublicMatch) => {
    const [home, away] = [slotText(view, index, m, "home"), slotText(view, index, m, "away")];
    if (m.homeScore === null) return `${home} vs ${away}`;
    if (m.decidedBy === "NO_RESULT") return `${home} vs ${away} (no result)`;
    const winner = m.winnerTeamId === m.homeTeamId ? home : away;
    const how =
      m.decidedBy === "PENALTIES"
        ? ` (${winner} won ${shootout === "Penalties" ? "on penalties" : `the ${shootout.toLowerCase()}`})`
        : m.decidedBy === "EXTRA_TIME"
          ? ` (after ${(sport.extraTime ?? "extra time").toLowerCase()})`
          : m.decidedBy === "WALKOVER"
            ? ` (${winner} won by walkover)`
            : m.decidedBy === "REVISED_TARGET"
              ? " (revised target)"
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
          // With a revised target the score alone does not say who won.
          submission.innings?.target ? null : submission.winnerTeamId,
        ),
      );
    }
    const { kind, ...fields } = submission;
    try {
      const res = await actions.api<{
        view: PublicView;
        resetMatchIds: string[];
        effects: Effects;
      }>(`matches/${match.id}/${kind}`, {
        method: kind === "clear" ? "POST" : "PUT",
        body: {
          ...fields,
          expectedVersion: match.version,
          confirmReset: confirmReset || undefined,
        },
      });
      actions.setView(res.view);
      const reset = res.resetMatchIds.length;
      // Tables always move with a first result; after a correction it is worth saying how.
      const corrected = match.homeScore !== null && kind !== "clear";
      const led = corrected ? effectLines(res.view, res.effects).slice(0, 3) : [];
      const also = [
        ...(reset > 0
          ? [reset === 1 ? "1 later result was reset" : `${reset} later results were reset`]
          : []),
        ...led,
      ]
        .map((text) => `. ${text}`)
        .join("");
      if (kind === "clear") {
        actions.notify(
          `Cleared ${scoreLine(match)}. To undo, enter it again${also || "."}`,
          "keep",
        );
      } else {
        actions.notify(
          `${kind === "forfeit" ? "Walkover recorded" : "Result saved"}${also}`,
          also ? "keep" : "success",
        );
      }
    } catch (error) {
      actions.setView(before);
      const warning = resetWarning(error);
      if (warning) {
        setPending({ match, submission, warning });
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
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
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
        <label className="flex items-center gap-2 text-sm font-medium max-sm:w-full">
          Team
          <Select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="min-w-0 sm:w-44"
          >
            <option value="">All teams</option>
            {[...view.teams]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </Select>
        </label>
        <div className="min-w-48 max-sm:w-full">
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
            {rounds.map((round, i) => (
              <section
                key={round.key}
                aria-label={`${stageTitle(stage, specOf(view, stage))}, ${round.title}`}
              >
                <details open={rounds.length <= MANY_ROUNDS || i < 2}>
                  {/* A stage of one round has said its name already. */}
                  <summary
                    hidden={
                      rounds.length === 1 && round.title === stageTitle(stage, specOf(view, stage))
                    }
                    className="cursor-pointer py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300"
                  >
                    <h3 className="inline">{round.title}</h3>
                    <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">
                      {round.matches.length} {round.matches.length === 1 ? "match" : "matches"}
                    </span>
                  </summary>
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
                </details>
              </section>
            ))}
          </div>
        </Card>
      ))}

      <ResetDialog
        view={view}
        warning={pending?.warning ?? null}
        confirmLabel={pending?.submission.kind === "clear" ? "Clear and reset" : "Save and reset"}
        describe={(id) => {
          const info = index.get(id);
          if (!info) return id;
          const where =
            info.roundName === info.label ? info.roundName : `${info.roundName} (${info.label})`;
          return `${where}: ${scoreLine(info.match)}`;
        }}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const edit = pending as PendingEdit;
          setPending(null);
          void save(edit.match, edit.submission, true);
        }}
      />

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
