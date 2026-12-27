import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { FormatMark } from "@/components/format/format-mark";
import { FlowSketch } from "@/components/format/stage-flow";
import { CreateWizard } from "@/components/create-wizard";
import { OwnTemplates, OwnTemplateWizard } from "@/components/own-templates";
import { RestoreForm } from "@/components/restore-form";
import { competitionById, competitionForm, COMPETITIONS } from "@/lib/competitions";
import { addStage } from "@/lib/design-edit";
import { DESIGN_TEMPLATES, designFromTemplate } from "@/lib/design-templates";
import { FORMATS } from "@/lib/tournament-config";
import { DEFAULT_WIZARD_FORM, type WizardForm } from "@/lib/wizard";

export const metadata: Metadata = { title: "Create a tournament" };

const STARTS = [
  {
    href: "/new?start=scratch",
    title: "Start from scratch",
    text: "Choose your sport and an ordinary format: a league, a cup, groups and a final.",
    note: "Best if you know what you want",
    mark: "ROUND_ROBIN",
  },
  {
    href: "/competitions",
    title: "Choose a real-world league or competition",
    text: "Premier League, T20 World Cup, Wimbledon and more. Stages, points and tie-breaks are set up for you.",
    note: `${COMPETITIONS.length} competitions`,
    mark: "GROUP_KNOCKOUT",
  },
  {
    href: "/new?start=template",
    title: "Use a ready-made Podium template",
    text: "Proven shapes for any sport, and the templates you saved yourself.",
    note: `${DESIGN_TEMPLATES.length} templates`,
    mark: "SINGLE_ELIM",
  },
  {
    href: "/new?start=custom",
    title: "Design a custom format",
    text: "Build it stage by stage and decide who goes where.",
    note: "Every setting is yours",
    mark: "CUSTOM",
  },
] as const;

type Query = Partial<Record<"start" | "format" | "template" | "competition" | "own", string>>;

/** The form a link asks for, or null when nothing was chosen yet. */
function startingForm({ start, format, template, competition }: Query): WizardForm | null {
  const form = DEFAULT_WIZARD_FORM;
  if (competition && competitionById(competition)) return competitionForm(competition);
  const ready = DESIGN_TEMPLATES.find((t) => t.id === template);
  if (ready) {
    const teams = ready.typicalTeams;
    return { ...form, format: "CUSTOM", teams, custom: designFromTemplate(ready.id, teams) };
  }
  const known = FORMATS.find((f) => f === format);
  if (known) return { ...form, format: known };
  if (start === "scratch") return form;
  if (start === "custom")
    return {
      ...form,
      format: "CUSTOM",
      custom: addStage({ stages: [], drawSeed: 1 }, "LEAGUE", form.teams),
    };
  return null;
}

export default async function NewTournamentPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const form = startingForm(query);
  const chosen = form !== null || query.own !== undefined;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-20 sm:pt-12">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Create a tournament</h1>
      {chosen ? (
        <>
          <p className="mt-2 mb-8 text-soft">
            Takes a minute or two. You add the teams afterwards.{" "}
            <Link href="/new" className="underline underline-offset-4">
              Start another way
            </Link>
          </p>
          {query.own !== undefined ? (
            <OwnTemplateWizard id={query.own} />
          ) : (
            form && <CreateWizard key={JSON.stringify(query)} initial={form} />
          )}
        </>
      ) : query.start === "backup" ? (
        <div className="mt-8">
          <RestoreForm />
        </div>
      ) : query.start === "template" ? (
        <Templates />
      ) : (
        <Starts />
      )}
    </div>
  );
}

function Starts() {
  return (
    <section aria-labelledby="start" className="mt-8">
      <h2 id="start" className="font-display text-xl font-bold">
        How would you like to create your tournament?
      </h2>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {STARTS.map(({ href, title, text, note, mark }, i) => (
          <li key={href} className="animate-rise" style={{ "--i": i } as CSSProperties}>
            <Link href={href} className="lift group flex h-full gap-5 rounded-card p-5 sm:p-6">
              <span className="h-fit rounded-control bg-sunken p-3 text-soft transition-colors group-hover:bg-gold group-hover:text-navy">
                <FormatMark format={mark} />
              </span>
              <span className="flex flex-col">
                <span className="font-display text-xl leading-snug font-bold">{title}</span>
                <span className="mt-2 text-soft">{text}</span>
                <span className="mt-auto pt-4 text-sm font-bold text-gold-ink">{note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-soft">
        Not sure? Start from scratch. You can change the format until the first match. Have a backup
        file?{" "}
        <Link href="/new?start=backup" className="font-semibold underline underline-offset-4">
          Restore a tournament
        </Link>
        .
      </p>
    </section>
  );
}

/** Enough for every template to show all of its stages. */
const SKETCH_TEAMS = 16;

function Templates() {
  return (
    <div className="mt-8">
      <OwnTemplates />
      <section aria-labelledby="podium-templates">
        <h2 id="podium-templates" className="font-display text-xl font-bold">
          Podium templates
        </h2>
        <p className="mt-1 text-sm text-soft">
          They work for any sport and fit themselves to your number of teams.
        </p>
        <ul className="stagger mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DESIGN_TEMPLATES.map((t) => (
            <li key={t.id}>
              <Link
                href={`/new?template=${t.id}`}
                aria-label={`Use ${t.name}`}
                className="lift flex h-full flex-col overflow-hidden rounded-card"
              >
                <span className="block h-32 border-b border-line bg-sunken/60 px-5 py-4">
                  <FlowSketch
                    design={designFromTemplate(t.id, SKETCH_TEAMS)}
                    teams={SKETCH_TEAMS}
                  />
                </span>
                <span className="flex flex-1 flex-col p-5">
                  <span className="text-lg leading-snug font-bold">{t.name}</span>
                  <span className="mt-1.5 text-sm text-soft">{t.description}</span>
                  <span className="mt-auto pt-4 text-sm text-muted">
                    {t.minTeams} teams or more. Similar to: {t.like}.
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
