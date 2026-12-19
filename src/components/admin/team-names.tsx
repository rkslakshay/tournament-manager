"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";
import type { PublicTeam } from "@/lib/public-view";
import type { AdminActions } from "./admin-app";

/** Correct team names. Works at any time, because results refer to teams by id. */
export function TeamNames({ teams, actions }: { teams: PublicTeam[]; actions: AdminActions }) {
  if (teams.length === 0) return null;
  return (
    <Card>
      <details>
        <summary className="cursor-pointer py-2 text-lg font-semibold">Edit team names</summary>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Fix a spelling mistake at any time. Results and fixtures stay the same.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {teams.map((team) => (
            <NameRow key={`${team.id}-${team.name}`} team={team} actions={actions} />
          ))}
        </ul>
      </details>
    </Card>
  );
}

function NameRow({ team, actions }: { team: PublicTeam; actions: AdminActions }) {
  const [name, setName] = useState(team.name);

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
          aria-label={`New name for ${team.name}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={actions.busy || name.trim() === "" || name.trim() === team.name}
        >
          Rename
        </Button>
      </form>
    </li>
  );
}
