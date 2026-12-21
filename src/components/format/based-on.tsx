"use client";

import Link from "next/link";
import { Trust } from "@/components/competitions/verification";
import { useCompetitions } from "@/components/use-competitions";
import type { Basis } from "@/lib/competitions";
import { tournamentConfigSchema } from "@/lib/tournament-config";
import { configFromForm, type WizardForm } from "@/lib/wizard";

/** Which real competition a format came from, and what the organizer made of it. */
export function BasisText({
  basis,
}: {
  /** `changes` are null while they are being worked out. */
  basis: Omit<Basis, "changes"> & { changes: string[] | null };
}) {
  const { competition, name, edition, changes } = basis;
  return (
    <div className="text-sm">
      <p>
        <span className="font-semibold">Based on: {name}</span> — {edition}.{" "}
        <Link
          href={`/competitions/${competition}`}
          prefetch={false}
          target="_blank"
          className="whitespace-nowrap underline underline-offset-4"
        >
          Rules and sources
          <span className="sr-only"> (opens a new tab)</span>
        </Link>
      </p>
      {changes && (
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          {changes.length === 0
            ? "No custom modifications."
            : `Custom modifications: ${changes.join("; ")}.`}
        </p>
      )}
    </div>
  );
}

/**
 * The origin of the format being set up, kept apart from the changes made to it, with everything
 * Podium does differently or does not know. Renders nothing for formats made from scratch.
 */
export function BasedOn({ form, open = false }: { form: WizardForm; open?: boolean }) {
  const { basedOn } = form;
  const library = useCompetitions(basedOn !== null);
  if (!basedOn || form.format !== "CUSTOM") return null;
  const competition = library?.competitionById(basedOn.competition);
  const config = tournamentConfigSchema.safeParse(configFromForm(form));
  const changes = library && config.success ? library.customChanges(config.data, form.teams) : null;
  const missing =
    competition?.facts.filter((f) => f.state === "MISSING").map((f) => f.label.toLowerCase()) ?? [];
  const unofficial =
    competition?.facts.filter((f) => f.state === "UNOFFICIAL").map((f) => f.label.toLowerCase()) ??
    [];
  return (
    <aside
      aria-label="Where this format comes from"
      className="space-y-3 rounded-lg border border-slate-300 bg-white p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900"
    >
      <BasisText basis={{ ...basedOn, changes }} />
      {competition && (
        <>
          <Trust status={competition.status} fidelity={competition.fidelity} />
          <details open={open} className="text-sm">
            <summary className="cursor-pointer py-3 font-semibold sm:py-1">
              What is different from the real competition
            </summary>
            <div className="mt-2 space-y-3">
              <List lines={competition.differs} />
              {competition.assumed.length > 0 && (
                <div>
                  <p className="font-medium">Filled in by Podium, as no source said it:</p>
                  <List lines={competition.assumed} />
                </div>
              )}
              {missing.length > 0 && (
                <p>
                  <span className="font-medium">For you to check:</span> the sources say nothing
                  about {missing.join(", ")}. Podium uses what is usual in {competition.sport}.
                </p>
              )}
              {unofficial.length > 0 && (
                <p>
                  <span className="font-medium">Not officially confirmed:</span>{" "}
                  {unofficial.join(", ")}.
                </p>
              )}
            </div>
          </details>
        </>
      )}
    </aside>
  );
}

const List = ({ lines }: { lines: string[] }) => (
  <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
);
