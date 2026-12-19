"use client";

import { useMemo, useState } from "react";
import { ShareButton } from "@/components/share-button";
import { StatusBadge } from "@/components/status-badge";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { useLiveView, type LiveMode } from "@/components/use-live-view";
import type { PublicView } from "@/lib/public-view";
import { Select } from "@/components/ui/field";
import { FORMAT_LABELS } from "@/lib/tournament-config";
import { indexMatches, specOf, stageTitle, teamNamer, type MatchInfo } from "@/lib/view-model";
import { fixturesCsv, standingsCsv } from "@/lib/csv";
import { Bracket } from "./bracket";
import { DownloadCsv } from "./download-csv";
import { FixturesList } from "./fixtures-list";
import { MatchCard } from "./match-card";
import { StandingsTable } from "./standings-table";

/** The public, read-only tournament page. */
export function PublicTournament({ initialView }: { initialView: PublicView }) {
  const { view, mode } = useLiveView(initialView);
  const index = useMemo(() => indexMatches(view), [view]);
  const name = teamNamer(view);
  const leagueStages = view.stages.filter((s) => s.standings !== null);

  /** Fixtures filter: one team's matches, or all of them when empty. */
  const [teamId, setTeamId] = useState("");

  const tabs: TabItem[] = [];
  if (leagueStages.length > 0) {
    tabs.push({
      id: "standings",
      label: "Standings",
      content: (
        <div className="space-y-4">
          <div className="flex justify-end">
            <DownloadCsv
              label="Download standings (CSV)"
              filename={`${view.tournament.slug}-standings.csv`}
              build={() => standingsCsv(view)}
            />
          </div>
          <div className={`grid gap-6 ${leagueStages.length > 1 ? "xl:grid-cols-2" : ""}`}>
            {leagueStages.map((stage) => (
              <StandingsTable
                key={stage.id}
                title={stageTitle(stage, specOf(view, stage))}
                rows={stage.standings ?? []}
                teamName={(id) => name(id)}
                qualifyingPlaces={
                  stage.type === "GROUP" ? (view.tournament.rules.advancePerGroup ?? 0) : 0
                }
              />
            ))}
          </div>
        </div>
      ),
    });
  }
  tabs.push({
    id: "fixtures",
    label: "Fixtures",
    content: (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm font-medium">
            Show
            <Select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="w-48">
              <option value="">All teams</option>
              {[...view.teams]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </Select>
          </label>
          <DownloadCsv
            label="Download fixtures (CSV)"
            filename={`${view.tournament.slug}-fixtures.csv`}
            build={() => fixturesCsv(view)}
          />
        </div>
        <FixturesList view={view} index={index} teamId={teamId} />
      </div>
    ),
  });
  const knockoutStages = view.stages.filter(
    (s) => s.type === "SINGLE_ELIM" || s.type === "DOUBLE_ELIM",
  );
  if (knockoutStages.length > 0) {
    tabs.push({
      id: "bracket",
      label: "Bracket",
      content: (
        <div className="space-y-8">
          {knockoutStages.map((stage) => (
            <Bracket key={stage.id} view={view} index={index} stage={stage} />
          ))}
        </div>
      ),
    });
  }
  // Follow the best default (which changes when the tournament starts) until the viewer picks a tab.
  const [picked, setPicked] = useState<string | null>(null);
  const active =
    picked ??
    (leagueStages.length > 0 ? "standings" : knockoutStages.length > 0 ? "bracket" : "fixtures");

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {view.tournament.sport} · {FORMAT_LABELS[view.tournament.format]} · {view.teams.length}{" "}
            teams
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{view.tournament.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <StatusBadge status={view.tournament.status} />
            <LiveIndicator mode={mode} />
          </div>
        </div>
        <ShareButton slug={view.tournament.slug} />
      </header>

      {view.championTeamId && (
        <p className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
          <span aria-hidden>🏆 </span>Champion: {name(view.championTeamId)}
        </p>
      )}

      <LiveNow view={view} index={index} />

      <div className="mt-6">
        {view.stages.length === 0 ? (
          <Upcoming view={view} />
        ) : (
          <Tabs label="Tournament sections" tabs={tabs} active={active} onChange={setPicked} />
        )}
      </div>
    </div>
  );
}

function Upcoming({ view }: { view: PublicView }) {
  return (
    <section aria-labelledby="teams-heading">
      <h2 id="teams-heading" className="font-semibold">
        Teams
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Fixtures appear once the organizer starts the tournament.
      </p>
      {view.teams.length > 0 && (
        <ol className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
          {view.teams.map((t) => (
            <li key={t.id}>
              <span className="inline-block w-8 tabular-nums text-slate-500 dark:text-slate-400">
                {t.seed}.
              </span>
              {t.name}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Tells viewers the page updates itself, and how. */
function LiveIndicator({ mode }: { mode: LiveMode }) {
  const text =
    mode === "live"
      ? "Updates automatically"
      : mode === "polling"
        ? "Refreshing every 10 s"
        : "Connecting…";
  return (
    <span className="text-xs text-slate-500 dark:text-slate-400" data-live-mode={mode}>
      {text}
    </span>
  );
}

/** Matches being played right now, pinned above the tabs. */
function LiveNow({ view, index }: { view: PublicView; index: Map<string, MatchInfo> }) {
  const live = view.stages.flatMap((s) => s.matches).filter((m) => m.status === "LIVE");
  if (live.length === 0) return null;
  return (
    <section aria-labelledby="live-now" className="mt-6">
      <h2 id="live-now" className="mb-2 text-sm font-semibold">
        Live now
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {live.map((match) => (
          <li key={match.id}>
            <MatchCard view={view} index={index} match={match} />
          </li>
        ))}
      </ul>
    </section>
  );
}
