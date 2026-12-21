import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trust } from "@/components/competitions/verification";
import { StageFlow } from "@/components/format/stage-flow";
import { StageStory } from "@/components/format/stage-story";
import { buttonClass } from "@/components/ui/button";
import { competitionById, competitionForm, COMPETITIONS, type Fact } from "@/lib/competitions";

export const dynamicParams = false;
export const generateStaticParams = () => COMPETITIONS.map(({ id }) => ({ id }));

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const competition = competitionById((await params).id);
  if (!competition) return {};
  return { title: `${competition.name}: format`, description: competition.summary };
}

const NOTES: Record<Fact["state"], string | null> = {
  CONFIRMED: null,
  NOT_APPLICABLE: null,
  UNOFFICIAL: "Not confirmed by an official source.",
  MISSING: "Not found in the sources that were read. Check this setting yourself.",
};

export default async function CompetitionPage({ params }: Props) {
  const c = competitionById((await params).id);
  if (!c) notFound();
  const { custom, teams } = competitionForm(c.id);
  if (!custom) notFound();
  const people = c.sport === "Tennis" ? "Players" : "Teams";
  const numbers: Array<[string, string | number]> = [
    ["Sport", c.sport],
    ["Where", c.countries.join(", ") || (c.region === "World" ? "Worldwide" : c.region)],
    ["Type", `${c.category}, ${c.shape.toLowerCase()}`],
    ["Season or edition", c.edition],
    [people, c.fits ? `${c.teams}, here ${c.fits[0]} to ${c.fits[1]}` : c.teams],
    ["Stages", c.stages],
    ["Matches", `${c.matches} in Podium`],
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <p className="text-sm">
        <Link href="/competitions" className="font-semibold underline underline-offset-4">
          All competitions
        </Link>
      </p>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{c.name}</h1>
          <p className="mt-3 text-lg text-slate-600 dark:text-slate-300">{c.summary}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Based on: {c.edition}</p>
          <div className="mt-4">
            <Trust status={c.status} fidelity={c.fidelity} />
          </div>
        </div>
        <Link
          href={`/new?competition=${c.id}`}
          className={buttonClass("primary", "lg", "w-full sm:w-auto")}
        >
          Use this format
        </Link>
      </div>

      <section aria-labelledby="stages" className="mt-10">
        <h2 id="stages" className="mb-3 text-xl font-semibold">
          How it runs in Podium
        </h2>
        <StageFlow design={custom} teams={teams} />
        <div className="mt-4">
          <StageStory design={custom} teams={teams} />
        </div>
      </section>

      <div className="mt-12 grid gap-x-12 gap-y-10 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="rules">
          <h2 id="rules" className="text-xl font-semibold">
            The rules of the real competition
          </h2>
          <dl className="mt-3 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {c.facts
              .filter((f) => f.state !== "NOT_APPLICABLE")
              .map(({ label, text, state }) => (
                <div key={label} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[9rem_1fr]">
                  <dt className="text-slate-600 dark:text-slate-300">{label}</dt>
                  <dd>
                    {text}
                    {NOTES[state] && (
                      <span
                        className={`block text-sm font-semibold text-gold-700 dark:text-gold-500 ${text ? "mt-1" : ""}`}
                      >
                        {NOTES[state]}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            {c.special.length > 0 && (
              <div className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[9rem_1fr]">
                <dt className="text-slate-600 dark:text-slate-300">Special rules</dt>
                <dd className="space-y-1">
                  {c.special.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </section>

        <div className="space-y-10">
          <Notes title="What Podium does differently" lines={c.differs} />
          <Notes
            title="Filled in by Podium"
            intro="No source said this. Check it before you start."
            lines={c.assumed}
          />
          <section aria-labelledby="facts">
            <h2 id="facts" className="text-xl font-semibold">
              At a glance
            </h2>
            <dl className="mt-3 text-sm">
              {numbers.map(([term, value]) => (
                <div key={term} className="grid grid-cols-[8rem_1fr] gap-4 py-1.5">
                  <dt className="text-slate-600 dark:text-slate-300">{term}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="sources">
            <h2 id="sources" className="text-xl font-semibold">
              Sources
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {c.readFrom}, read on <time dateTime={c.checkedOn}>{c.checkedOn}</time>. Rules change
              between seasons, so compare them with the current ones.
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {c.sources.map(({ url, unofficial }) => (
                <li key={url}>
                  <a
                    href={url}
                    rel="noreferrer"
                    target="_blank"
                    className="break-all underline underline-offset-4"
                  >
                    {new URL(url).hostname.replace(/^www\./, "")}
                    {decodeURIComponent(new URL(url).pathname).slice(0, 60)}
                    <span className="sr-only"> (opens a new tab)</span>
                  </a>
                  {unofficial && " (unofficial)"}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              Podium is not connected with this competition, so its logo is not shown. The name only
              says whose format this is.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Notes({ title, intro, lines }: { title: string; intro?: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <section>
      <h2 className="text-xl font-semibold">{title}</h2>
      {intro && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{intro}</p>}
      <ul className="mt-3 list-disc space-y-1.5 pl-5">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
