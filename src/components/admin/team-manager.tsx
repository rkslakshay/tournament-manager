"use client";

import Link from "next/link";
import { useState, type DragEvent, type FormEvent } from "react";
import { Crest } from "@/components/crest";
import { Icon } from "@/components/icon";
import { useMoves } from "@/components/use-moves";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inputClass } from "@/components/ui/field";
import type { PublicTeam } from "@/lib/public-view";
import { shuffle } from "@/engine/random";
import { moveItem, nameProblem, parseTeams } from "@/lib/team-list";
import { MAX_TEAMS } from "@/lib/tournament-config";
import type { AdminActions } from "./admin-app";

interface Props {
  teams: PublicTeam[];
  actions: AdminActions;
}

/** Said where names are typed, before anybody types one. */
function PublicNote() {
  return (
    <>
      Everyone with the public link can read the names (
      <Link href="/privacy" className="underline">
        privacy
      </Link>
      ).
    </>
  );
}

/** Add, remove and reseed teams before the tournament starts. */
export function TeamManager({ teams, actions }: Props) {
  const [text, setText] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const list = useMoves<HTMLOListElement>(teams.map((t) => t.id).join());
  const names = parseTeams(text);
  /** Top seeds that a shuffle leaves alone. */
  const [keep, setKeep] = useState(0);
  const rated = teams.some((t) => t.rating !== null);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (names.length === 0) return;
    const problem = nameProblem(names);
    if (problem) return actions.notify(problem, "error");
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <form onSubmit={add} className="space-y-3">
          <label htmlFor="team-names" className="font-display block text-lg font-bold">
            Add teams
          </label>
          <p id="team-names-hint" className="text-sm text-muted">
            Paste a list, one team per line. Add them strongest first: the order becomes the
            seeding. <PublicNote />
          </p>
          <details className="text-sm text-soft">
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
            className={`${inputClass} h-auto! py-2`}
            placeholder={"Red Lions\nBlue Sharks\nGreen Eagles"}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted">
              {names.length > 0 ? `${names.length} to add` : `${teams.length} / ${MAX_TEAMS} teams`}
            </span>
            <Button type="submit" disabled={names.length === 0 || actions.busy}>
              Add {names.length > 1 ? `${names.length} teams` : "team"}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="font-display text-lg font-bold">Teams and seeding</h2>
        <p className="mt-1 text-sm text-muted">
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
                className="h-10 rounded-control border border-field bg-surface px-1.5 text-base sm:h-8 sm:text-sm"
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
          <p className="mt-4 rounded-card border border-dashed border-line-strong px-5 py-10 text-center text-sm text-soft">
            No teams yet. The first one you add is seed 1.
          </p>
        ) : (
          <ol ref={list} className="mt-3 divide-y divide-line" aria-label="Teams by seed">
            {teams.map((team, i) => (
              <li
                key={team.id}
                data-move={team.id}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDrop(e, i)}
                className={`flex flex-wrap items-center rounded-control py-1.5 transition-opacity ${dragIndex === i ? "opacity-50" : ""}`}
              >
                {/* The buttons take a line of their own where the name would have no room next to them. */}
                <span className="flex min-w-0 flex-1 basis-52 items-center gap-1.5 sm:gap-2">
                  <span aria-hidden className="cursor-grab select-none px-1 text-muted">
                    ⋮⋮
                  </span>
                  <span className="font-score w-6 text-right text-sm text-muted">{team.seed}</span>
                  <Crest name={team.name} className="mx-1 text-xs" />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block leading-snug font-semibold">{team.name}</span>
                    {(team.region || team.rating !== null) && (
                      <span className="block text-xs text-muted">
                        {[team.region, team.rating].filter((x) => x !== null).join(", ")}
                      </span>
                    )}
                  </span>
                </span>
                <span className="ml-auto flex gap-1.5 pl-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-w-10 px-0! sm:min-w-8"
                    aria-label={`Move ${team.name} up`}
                    disabled={i === 0 || actions.busy}
                    onClick={() => reorder(i, i - 1)}
                  >
                    <Icon name="up" className="size-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-w-10 px-0! sm:min-w-8"
                    aria-label={`Move ${team.name} down`}
                    disabled={i === teams.length - 1 || actions.busy}
                    onClick={() => reorder(i, i + 1)}
                  >
                    <Icon name="down" className="size-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-w-10 px-0! sm:min-w-8"
                    aria-label={`Remove ${team.name}`}
                    disabled={actions.busy}
                    onClick={() =>
                      actions.run(
                        () => actions.api(`teams/${team.id}`, { method: "DELETE" }),
                        `${team.name} removed`,
                      )
                    }
                  >
                    <Icon name="close" className="size-4" />
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
