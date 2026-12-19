"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inputClass } from "@/components/ui/field";
import type { PublicTeam } from "@/lib/public-view";
import { shuffle } from "@/engine/random";
import { moveItem, parseTeams } from "@/lib/team-list";
import { MAX_TEAMS } from "@/lib/tournament-config";
import type { AdminActions } from "./admin-app";

interface Props {
  teams: PublicTeam[];
  actions: AdminActions;
}

/** Add, remove and reseed teams before the tournament starts. */
export function TeamManager({ teams, actions }: Props) {
  const [text, setText] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const names = parseTeams(text);
  /** Top seeds that a shuffle leaves alone. */
  const [keep, setKeep] = useState(0);
  const rated = teams.some((t) => t.rating !== null);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (names.length === 0) return;
    const ok = await actions.run(
      () => actions.api("teams", { method: "POST", body: { names } }),
      `${names.length} team(s) added`,
    );
    if (ok) setText("");
  }

  async function saveOrder(order: readonly PublicTeam[], message = "Seeds updated") {
    const teamIds = order.map((t) => t.id);
    await actions.run(
      () => actions.api("teams/order", { method: "PUT", body: { teamIds } }),
      message,
    );
  }

  async function reorder(from: number, to: number) {
    if (from !== to) await saveOrder(moveItem(teams, from, to));
  }

  function shuffleSeeds() {
    const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
    const order = [...teams.slice(0, keep), ...shuffle(teams.slice(keep), seed)];
    void saveOrder(order, "Seeds drawn at random");
  }

  function sortByRating() {
    void saveOrder([...teams].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1)));
  }

  function onDrop(event: DragEvent, to: number) {
    event.preventDefault();
    if (dragIndex !== null) void reorder(dragIndex, to);
    setDragIndex(null);
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <form onSubmit={add} className="space-y-3">
          <label htmlFor="team-names" className="block font-semibold">
            Add teams
          </label>
          <p id="team-names-hint" className="text-sm text-slate-500 dark:text-slate-400">
            Paste a list, one team per line. Add them strongest first: the order becomes the
            seeding.
          </p>
          <details className="text-sm text-slate-600 dark:text-slate-300">
            <summary className="cursor-pointer py-2.5 font-medium">Add regions or ratings</summary>
            <p className="pb-1">
              Write them after the name, like this: Red Lions | North | 1500. A region can keep
              teams apart in a draw, and a rating can decide the seeding.
            </p>
          </details>
          <textarea
            id="team-names"
            aria-describedby="team-names-hint"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`${inputClass} h-auto py-2`}
            placeholder={"Red Lions\nBlue Sharks\nGreen Eagles"}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {names.length > 0 ? `${names.length} to add` : `${teams.length} / ${MAX_TEAMS} teams`}
            </span>
            <Button type="submit" disabled={names.length === 0 || actions.busy}>
              Add {names.length > 1 ? `${names.length} teams` : "team"}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="font-semibold">Teams and seeding</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Seed 1 is the strongest. Drag, or use the arrow buttons, to reorder.
        </p>
        {teams.length > 2 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Button size="sm" variant="secondary" disabled={actions.busy} onClick={shuffleSeeds}>
              Shuffle
            </Button>
            <label className="flex items-center gap-2">
              but keep
              <select
                value={keep}
                onChange={(e) => setKeep(Number(e.target.value))}
                className="h-10 rounded-md border border-slate-300 bg-white px-1.5 text-base sm:h-8 sm:text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value={0}>nobody in place</option>
                {[1, 2, 4, 8, 16, 32]
                  .filter((n) => n <= teams.length - 2)
                  .map((n) => (
                    <option key={n} value={n}>
                      the top {n} in place
                    </option>
                  ))}
              </select>
            </label>
            {rated && (
              <Button size="sm" variant="secondary" disabled={actions.busy} onClick={sortByRating}>
                Sort by rating
              </Button>
            )}
          </div>
        )}
        {teams.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No teams yet.</p>
        ) : (
          <ol
            className="mt-3 divide-y divide-slate-200 dark:divide-slate-800"
            aria-label="Teams by seed"
          >
            {teams.map((team, i) => (
              <li
                key={team.id}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDrop(e, i)}
                className={`flex items-center gap-2 py-2 ${dragIndex === i ? "opacity-50" : ""}`}
              >
                <span aria-hidden className="cursor-grab select-none px-1 text-slate-400">
                  ⋮⋮
                </span>
                <span className="w-8 text-right text-sm tabular-nums text-slate-500 dark:text-slate-400">
                  {team.seed}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{team.name}</span>
                  {(team.region || team.rating !== null) && (
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                      {[team.region, team.rating].filter((x) => x !== null).join(", ")}
                    </span>
                  )}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Move ${team.name} up`}
                  disabled={i === 0 || actions.busy}
                  onClick={() => reorder(i, i - 1)}
                >
                  ↑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Move ${team.name} down`}
                  disabled={i === teams.length - 1 || actions.busy}
                  onClick={() => reorder(i, i + 1)}
                >
                  ↓
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${team.name}`}
                  disabled={actions.busy}
                  onClick={() =>
                    actions.run(
                      () => actions.api(`teams/${team.id}`, { method: "DELETE" }),
                      `${team.name} removed`,
                    )
                  }
                >
                  ✕
                </Button>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
