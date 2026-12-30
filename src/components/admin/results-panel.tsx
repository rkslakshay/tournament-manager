"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Chips } from "@/components/ui/chips";
import { useMoves } from "@/components/use-moves";
import { Progress } from "@/components/progress";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { failureText } from "@/lib/api-client";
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
import { mayDo } from "@/lib/roles";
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
  const organizes = mayDo(actions.role, "ORGANIZER");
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
      if (warning && !organizes) {
        actions.notify(
          "Not saved: this changes who plays in later matches that have a result. Ask the organizer to correct it.",
          "error",
        );
      } else if (warning) {
        setPending({ match, submission, warning });
      } else {
        actions.notify(failureText(error), "error");
      }
      // `before` can be out of date, and without an answer the result may be saved all the same.
      await actions.refresh();
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Chips
          label="Show matches"
          options={FILTERS.map((f) => ({ ...f, label: `${f.label} (${count(f.id)})` }))}
          value={filter}
          onChange={setPicked}
        />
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
          <p className="text-sm text-soft">
            {count("done")} of {count("done") + count("open")} matches played
          </p>
          <Progress className="mt-2" done={count("done")} of={count("done") + count("open")} />
        </div>
      </div>
      {stages.length === 0 && (
        <p className="rounded-card border border-dashed border-line-strong px-5 py-10 text-center text-soft">
          No matches here yet.
        </p>
      )}

      {stages.map(({ stage, rounds }) => (
        <Card key={stage.id} className="max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
          <h2 className="font-display text-lg font-bold">
            {stageTitle(stage, specOf(view, stage))}
          </h2>
          <div className="mt-3 space-y-4">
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
                    className="cursor-pointer py-2.5 text-sm font-bold"
                  >
                    <h3 className="inline">{round.title}</h3>
                    <span className="ml-2 font-normal text-muted">
                      {round.matches.length} {round.matches.length === 1 ? "match" : "matches"}
                    </span>
                  </summary>
                  <MatchRows key={`${filter} ${teamId}`} ids={round.matches.map((m) => m.id)}>
                    {round.matches.map((match) => (
                      <ResultRow
                        key={`${match.id}-${match.version}-${match.status}`}
                        view={view}
                        index={index}
                        info={index.get(match.id) as MatchInfo}
                        stage={stage}
                        saving={savingId === match.id}
                        onSave={(result) => save(match, { kind: "result", ...result })}
                        onForfeit={
                          organizes
                            ? () => setForfeiting({ match, teamId: match.homeTeamId ?? "" })
                            : undefined
                        }
                        onToggleLive={() => toggleLive(match)}
                        onClear={organizes ? () => setClearing(match) : undefined}
                      />
                    ))}
                  </MatchRows>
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
                <label key={teamId} className="flex items-center gap-2 min-h-10">
                  <input
                    type="radio"
                    name="forfeit-team"
                    checked={forfeiting.teamId === teamId}
                    onChange={() => setForfeiting({ ...forfeiting, teamId })}
                    className="accent-accent"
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

/** When a match that was entered leaves the list, the others close the gap. */
function MatchRows({ ids, children }: { ids: string[]; children: ReactNode }) {
  const list = useMoves<HTMLUListElement>(ids.join());
  return (
    <ul ref={list} className="animate-rise space-y-2">
      {children}
    </ul>
  );
}
