"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Select, TextInput } from "@/components/ui/field";
import type { Adjustment } from "@/engine/types";
import { ApiError } from "@/lib/api-client";
import { effectLines } from "@/lib/change-text";
import type { Effects } from "@/lib/changes";
import type { PublicTeam, PublicView } from "@/lib/public-view";
import { indexMatches, specOf, stageTitle, teamNamer } from "@/lib/view-model";
import type { AdminActions } from "./admin-app";
import { ResetDialog, resetWarning, type ResetWarning } from "./reset-dialog";

/** A change of one team that can reset later results. */
interface TeamChange {
  path: string;
  body: Record<string, unknown>;
  /** What to say when it is done. */
  done: string;
}

/**
 * Correct team names at any time; after the start, also take out a team that left, let it back in,
 * and add or take away points. Results refer to teams by id.
 */
export function TeamNames({
  view,
  actions,
  open,
}: {
  view: PublicView;
  actions: AdminActions;
  /** Chosen from the sections of a small screen, where nothing else is shown. */
  open: boolean;
}) {
  const [leaving, setLeaving] = useState<PublicTeam | null>(null);
  const [returning, setReturning] = useState<PublicTeam | null>(null);
  const [voidResults, setVoidResults] = useState(false);
  const [reopen, setReopen] = useState(true);
  const [pending, setPending] = useState<{ change: TeamChange; warning: ResetWarning } | null>(
    null,
  );
  const { teams, stages, tournament } = view;
  if (teams.length === 0) return null;
  const started = tournament.status === "IN_PROGRESS" || tournament.status === "COMPLETED";
  const tables = adjustableTables(view);
  const voidable = stages.some((s) => s.type === "GROUP" || s.type === "ROUND_ROBIN");

  async function apply(change: TeamChange, confirmReset = false) {
    try {
      const { effects } = await actions.api<{ effects: Effects }>(change.path, {
        method: "PUT",
        body: { ...change.body, confirmReset: confirmReset || undefined },
      });
      await actions.refresh();
      const lines = effectLines(view, effects);
      actions.notify([change.done, ...lines.slice(0, 3)].join(". "), "keep");
    } catch (error) {
      const warning = resetWarning(error);
      if (warning) return setPending({ change, warning });
      actions.notify(
        error instanceof ApiError ? error.message : "Something went wrong. Try again.",
        "error",
      );
    }
  }

  return (
    <Card>
      <details open={open}>
        <summary className="cursor-pointer py-2 text-lg font-semibold">
          {started ? "Teams: names, points, withdrawals" : "Edit team names"}
        </summary>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Fix a spelling mistake at any time. Results and fixtures stay the same.
        </p>
        <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
          {teams.map((team) =>
            started ? (
              <TeamRow
                key={`${team.id}-${team.name}-${JSON.stringify(team.adjustments)}`}
                team={team}
                tables={tables}
                actions={actions}
                onPoints={(adjustments, done) =>
                  apply({ path: `teams/${team.id}/adjustments`, body: { adjustments }, done })
                }
                onWithdraw={() => {
                  setVoidResults(false);
                  setLeaving(team);
                }}
                onReturn={() => {
                  setReopen(true);
                  setReturning(team);
                }}
              />
            ) : (
              <li key={`${team.id}-${team.name}`} className="py-1.5">
                <NameForm team={team} actions={actions} />
              </li>
            ),
          )}
        </ul>
      </details>

      <ConfirmDialog
        open={leaving !== null}
        title={`Withdraw ${leaving?.name ?? "this team"}?`}
        confirmLabel="Withdraw team"
        tone="danger"
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          const team = leaving as PublicTeam;
          setLeaving(null);
          void apply({
            path: `teams/${team.id}/withdrawn`,
            body: { withdrawn: true, voidResults },
            done: voidResults
              ? `${team.name} has withdrawn, and the tables leave out its matches`
              : `${team.name} has withdrawn. Their open matches are walkovers`,
          });
        }}
      >
        <p>
          Its opponents win every match it still has to play, now and in later rounds.{" "}
          {!voidable && "Results it already has stay. "}You can let it back in.
        </p>
        {voidable && (
          <fieldset className="mt-3">
            <legend className="font-medium">Its matches in league tables</legend>
            {[false, true].map((value) => (
              <label key={String(value)} className="flex min-h-10 items-center gap-2">
                <input
                  type="radio"
                  name="void-results"
                  checked={voidResults === value}
                  onChange={() => setVoidResults(value)}
                  className="size-4 shrink-0 accent-accent-600"
                />
                {value
                  ? "None of them count, as if it had never taken part"
                  : "Results it has stay, and the rest are walkovers"}
              </label>
            ))}
            <p className="mt-1 text-xs">
              Many leagues leave results out when a team has played less than half of its matches.
            </p>
          </fieldset>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={returning !== null}
        title={`Let ${returning?.name ?? "this team"} back in?`}
        confirmLabel="Let back in"
        onCancel={() => setReturning(null)}
        onConfirm={() => {
          const team = returning as PublicTeam;
          setReturning(null);
          void apply({
            path: `teams/${team.id}/withdrawn`,
            body: { withdrawn: false, reopen },
            done: reopen
              ? `${team.name} is back, and can play the matches it missed`
              : `${team.name} is back from now on`,
          });
        }}
      >
        <p>It plays its next matches as usual, and its earlier results count.</p>
        <label className="mt-2 flex min-h-10 items-center gap-2">
          <input
            type="checkbox"
            checked={reopen}
            onChange={(e) => setReopen(e.target.checked)}
            className="size-4 shrink-0 accent-accent-600"
          />
          Also play the matches it lost by walkover while it was away
        </label>
      </ConfirmDialog>

      <ResetDialog
        view={view}
        warning={pending?.warning ?? null}
        confirmLabel="Save and reset"
        describe={(id) => describeMatch(view, id)}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const { change } = pending as { change: TeamChange };
          setPending(null);
          void apply(change, true);
        }}
      />
    </Card>
  );
}

function describeMatch(view: PublicView, matchId: string): string {
  const info = indexMatches(view).get(matchId);
  if (!info) return matchId;
  const name = teamNamer(view);
  const { homeTeamId, awayTeamId, homeScore, awayScore } = info.match;
  const score = homeScore === null ? "vs" : `${homeScore}–${awayScore}`;
  return `${info.label}: ${name(homeTeamId)} ${score} ${name(awayTeamId)}`;
}

/** League tables points can be added to or taken from, as `stage` of an adjustment names them. */
function adjustableTables(view: PublicView): Array<{ id: string | null; title: string }> {
  const { custom } = view.tournament.rules;
  if (custom)
    return custom.stages
      .filter((s) => s.kind === "LEAGUE" || s.kind === "SWISS")
      .map((s) => ({ id: s.id, title: s.name }));
  const table = view.stages.find((s) => s.standings !== null);
  return table ? [{ id: null, title: stageTitle(table, specOf(view, table)) }] : [];
}

const signed = (points: number) => `${points > 0 ? "+" : "−"}${Math.abs(points)}`;

function TeamRow({
  team,
  tables,
  actions,
  onPoints,
  onWithdraw,
  onReturn,
}: {
  team: PublicTeam;
  tables: Array<{ id: string | null; title: string }>;
  actions: AdminActions;
  onPoints: (adjustments: Adjustment[], done: string) => void;
  onWithdraw: () => void;
  onReturn: () => void;
}) {
  // A large field would otherwise put hundreds of forms on the page.
  const [open, setOpen] = useState(false);
  const total = team.adjustments.reduce((sum, a) => sum + a.points, 0);
  return (
    <li>
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer py-2.5">
          <span className="font-medium">{team.name}</span>
          {(team.withdrawn || total !== 0) && (
            <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">
              {[
                team.withdrawn && (team.voided ? "withdrawn, results left out" : "withdrawn"),
                total !== 0 && `${signed(total)} points`,
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          )}
        </summary>
        {open && (
          <div className="space-y-5 pt-1 pb-4">
            <NameForm team={team} actions={actions} />
            {tables.length > 0 && (
              <PointsForm team={team} tables={tables} busy={actions.busy} onSave={onPoints} />
            )}
            <Button
              variant="secondary"
              disabled={actions.busy}
              onClick={team.withdrawn ? onReturn : onWithdraw}
            >
              {team.withdrawn ? `Let ${team.name} back in…` : `Withdraw ${team.name}…`}
            </Button>
          </div>
        )}
      </details>
    </li>
  );
}

function PointsForm({
  team,
  tables,
  busy,
  onSave,
}: {
  team: PublicTeam;
  tables: Array<{ id: string | null; title: string }>;
  busy: boolean;
  onSave: (adjustments: Adjustment[], done: string) => void;
}) {
  const [direction, setDirection] = useState<-1 | 1>(-1);
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [table, setTable] = useState(0);
  const amount = Number(points);
  const valid = amount > 0 && amount <= 100 && Number.isInteger(amount * 2) && reason.trim() !== "";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    const added = {
      points: direction * amount,
      reason: reason.trim(),
      stage: tables[table]?.id ?? null,
    };
    onSave([...team.adjustments, added], `${team.name}: ${signed(added.points)} points`);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Points added or taken away</legend>
        {team.adjustments.length > 0 && (
          <ul className="text-sm">
            {team.adjustments.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-3">
                <span>
                  <span className="font-semibold tabular-nums">{signed(a.points)}</span> {a.reason}
                  {tables.length > 1 && `, ${tables.find((t) => t.id === a.stage)?.title ?? ""}`}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  aria-label={`Undo ${signed(a.points)} points: ${a.reason}`}
                  onClick={() =>
                    onSave(
                      team.adjustments.filter((_, at) => at !== i),
                      `${team.name}: point change undone`,
                    )
                  }
                >
                  Undo
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <Field label="Change">
            {(id) => (
              <Select
                id={id}
                value={direction}
                onChange={(e) => setDirection(Number(e.target.value) as -1 | 1)}
              >
                <option value={-1}>Take away</option>
                <option value={1}>Add</option>
              </Select>
            )}
          </Field>
          <Field label="Points">
            {(id) => (
              <TextInput
                id={id}
                type="number"
                inputMode="decimal"
                min={0.5}
                max={100}
                step={0.5}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
              />
            )}
          </Field>
        </div>
        {tables.length > 1 && (
          <Field label="In the table of">
            {(id) => (
              <Select id={id} value={table} onChange={(e) => setTable(Number(e.target.value))}>
                {tables.map((t, i) => (
                  <option key={t.title} value={i}>
                    {t.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Reason" hint="Everybody can read it under the table.">
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              value={reason}
              maxLength={120}
              placeholder="Ineligible player"
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" variant="secondary" disabled={busy || !valid}>
          Save points
        </Button>
      </fieldset>
    </form>
  );
}

function NameForm({ team, actions }: { team: PublicTeam; actions: AdminActions }) {
  const [name, setName] = useState(team.name);
  const changed = name.trim() !== "" && name.trim() !== team.name;

  function submit(event: FormEvent) {
    event.preventDefault();
    void actions.run(
      () => actions.api(`teams/${team.id}`, { method: "PATCH", body: { name } }),
      `Renamed ${team.name} to ${name.trim()}`,
      "keep",
    );
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <TextInput
        className="min-w-0 flex-1"
        aria-label={`New name for ${team.name}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={60}
        required
      />
      <Button type="submit" variant="secondary" disabled={actions.busy || !changed}>
        Rename
      </Button>
    </form>
  );
}
