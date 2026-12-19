"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextInput } from "@/components/ui/field";
import type { PublicTeam } from "@/lib/public-view";
import type { AdminActions } from "./admin-app";

interface Props {
  teams: PublicTeam[];
  /** Teams can leave while matches are still being played. */
  running: boolean;
  actions: AdminActions;
}

/** Correct team names, and take out a team that left. Results refer to teams by id. */
export function TeamNames({ teams, running, actions }: Props) {
  const [leaving, setLeaving] = useState<PublicTeam | null>(null);
  if (teams.length === 0) return null;

  const setWithdrawn = (team: PublicTeam, withdrawn: boolean) =>
    actions.run(
      () => actions.api(`teams/${team.id}/withdrawn`, { method: "PUT", body: { withdrawn } }),
      withdrawn
        ? `${team.name} has withdrawn. Their open matches are walkovers`
        : `${team.name} is back. To play a walkover after all, clear it under Finished`,
      "keep",
    );

  return (
    <Card>
      <details>
        <summary className="cursor-pointer py-2 text-lg font-semibold">
          {running ? "Edit or withdraw teams" : "Edit team names"}
        </summary>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Fix a spelling mistake at any time. Results and fixtures stay the same.
          {running &&
            " If a team leaves, withdraw it: its opponents win the matches it still has to play."}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {teams.map((team) => (
            <NameRow key={`${team.id}-${team.name}`} team={team} actions={actions}>
              {running && (
                <Button
                  variant="ghost"
                  disabled={actions.busy}
                  aria-label={team.withdrawn ? `Let ${team.name} back in` : `Withdraw ${team.name}`}
                  onClick={() =>
                    team.withdrawn ? void setWithdrawn(team, false) : setLeaving(team)
                  }
                >
                  {team.withdrawn ? "Let back in" : "Withdraw…"}
                </Button>
              )}
            </NameRow>
          ))}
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
          void setWithdrawn(team, true);
        }}
      >
        Results it already has stay. Its opponents win every match it still has to play, now and in
        later rounds. You can let it back in.
      </ConfirmDialog>
    </Card>
  );
}

function NameRow({
  team,
  actions,
  children,
}: {
  team: PublicTeam;
  actions: AdminActions;
  children: ReactNode;
}) {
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
    <li>
      <form onSubmit={submit} className="flex items-center gap-2">
        <TextInput
          className="min-w-0 flex-1"
          aria-label={`New name for ${team.name}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
        />
        {/* One button fits beside the name in the narrow column. */}
        {changed || !children ? (
          <Button type="submit" variant="secondary" disabled={actions.busy || !changed}>
            Rename
          </Button>
        ) : (
          children
        )}
      </form>
    </li>
  );
}
