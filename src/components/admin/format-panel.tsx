"use client";

import { useState } from "react";
import { BasedOn, BasisText } from "@/components/format/based-on";
import { FormatEditor, formatSummary } from "@/components/format/format-editor";
import { SaveTemplate } from "@/components/format/save-template";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PublicView } from "@/lib/public-view";
import { tournamentConfigSchema } from "@/lib/tournament-config";
import { configOf } from "@/lib/view-model";
import { configFromForm, formFromConfig, type WizardForm } from "@/lib/wizard";
import type { AdminActions } from "./admin-app";

/** Show the format, and change it as long as the tournament has not started. Later it can be saved to use again. */
export function FormatPanel({ view, actions }: { view: PublicView; actions: AdminActions }) {
  const { name, sport } = view.tournament;
  // A preview needs some teams, even before the first is added.
  const current = formFromConfig(name, sport, configOf(view), view.teams.length || 8);
  const [draft, setDraft] = useState<WizardForm | null>(null);
  const started = view.tournament.status !== "DRAFT" && view.tournament.status !== "REGISTRATION";

  if (!draft) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4 sm:p-5">
        <div>
          <h2 className="text-lg font-semibold">Format</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {formatSummary(current)}
          </p>
          {view.tournament.basis && (
            <div className="mt-2">
              <BasisText basis={view.tournament.basis} />
            </div>
          )}
        </div>
        {started ? (
          <SaveTemplate form={current} />
        ) : (
          <Button variant="secondary" onClick={() => setDraft(current)}>
            Change format
          </Button>
        )}
      </Card>
    );
  }

  const config = configFromForm(draft);
  const valid = tournamentConfigSchema.safeParse(config).success;

  async function save() {
    const saved = await actions.run(
      () => actions.api("format", { method: "PUT", body: { config } }),
      "Format changed",
    );
    if (saved) setDraft(null);
  }

  return (
    <section
      aria-label="Change format"
      className="space-y-6 rounded-lg border border-accent-600 p-4 sm:p-6"
    >
      <BasedOn form={draft} />
      <FormatEditor
        form={draft}
        errors={{}}
        onChange={(fields) => setDraft({ ...draft, ...fields })}
      />
      <SaveTemplate form={draft} />
      <div className="flex gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
        <Button disabled={!valid || actions.busy} onClick={save}>
          Save format
        </Button>
        <Button variant="secondary" onClick={() => setDraft(null)}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
