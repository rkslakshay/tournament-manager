import type { Metadata } from "next";
import { Library } from "@/components/competitions/library";
import type { CompetitionCard } from "@/lib/competition-search";
import { COMPETITIONS } from "@/lib/competitions";

export const metadata: Metadata = {
  title: "Real competitions",
  description:
    "Start your tournament with the format of a real league or cup, with its sources and everything Podium does differently.",
};

export default function CompetitionsPage() {
  const cards = COMPETITIONS.map((c): CompetitionCard => ({
    id: c.id,
    name: c.name,
    sport: c.sport,
    countries: c.countries,
    region: c.region,
    category: c.category,
    shape: c.shape,
    summary: c.summary,
    teams: c.teams,
    stages: c.stages,
    status: c.status,
    fidelity: c.fidelity,
    edition: c.edition,
  }));
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Play it like a real competition
      </h1>
      <p className="mt-3 mb-8 max-w-2xl text-slate-600 dark:text-slate-300">
        Choose a league or cup and Podium sets up its stages, points and tie-breaks for you. Then
        change whatever you like. Each one shows where its rules were read, what is missing, and how
        closely Podium can play it. Research that nobody checked is not offered here.
      </p>
      <Library competitions={cards} />
    </div>
  );
}
