"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Removed } from "@/components/removed";
import { ShareButton } from "@/components/share-button";
import { TournamentHeader } from "@/components/tournament-header";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { useLiveView, type LiveMode } from "@/components/use-live-view";
import type { PublicView } from "@/lib/public-view";
import { KickOffTime } from "@/components/kick-off-time";
import { Select } from "@/components/ui/field";
import { groupTitle } from "@/engine/design";
import { teamStory } from "@/lib/team-story";
import {
  indexMatches,
  placesOf,
  specOf,
  stageTitle,
  teamNamer,
  type MatchInfo,
} from "@/lib/view-model";
import { fixturesCsv, standingsCsv } from "@/lib/csv";
import { progressOf } from "@/lib/dashboard";
import { Crest } from "@/components/crest";
import { Progress } from "@/components/progress";
import { Bracket } from "./bracket";
import { Champion } from "./champion";
import { DownloadCsv } from "./download-csv";
import { FormatTab } from "./format-tab";
import { SignUpForm } from "./sign-up-form";
import { FixturesList } from "./fixtures-list";
import { MatchCard } from "./match-card";
import { StandingsTable } from "./standings-table";
import { TeamPanel } from "./team-panel";

const teamKey = (slug: string) => `podium:team:${slug}`;

/** The public, read-only tournament page. */
export function PublicTournament({
  initialView,
  initialTeam = "",
}: {
  initialView: PublicView;
  /** From a link to one team. */
  initialTeam?: string;
}) {
  const { view, mode, removed } = useLiveView(initialView);
  const index = useMemo(() => indexMatches(view), [view]);
  const name = teamNamer(view);
  const withdrawn = new Set(view.teams.filter((t) => t.withdrawn).map((t) => t.id));
  const leagueStages = view.stages.filter((s) => s.standings !== null);

  const { rules, slug } = view.tournament;
  const [picked, setPicked] = useState<string | null>(initialTeam ? "fixtures" : null);

  /** The team a viewer follows; its matches replace the list of all of them. */
  const [teamId, setTeamId] = useState(initialTeam);
  useEffect(() => {
    // Remembered from an earlier visit, unless the link names a team.
    if (!initialTeam) setTeamId(localStorage.getItem(teamKey(slug)) ?? "");
  }, [initialTeam, slug]);
  const team = view.teams.find((t) => t.id === teamId);

  function follow(id: string) {
    setTeamId(id);
    setPicked("fixtures");
    if (id) localStorage.setItem(teamKey(slug), id);
    else localStorage.removeItem(teamKey(slug));
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("team", id);
    else url.searchParams.delete("team");
    window.history.replaceState(window.history.state, "", url);
  }

  const played = progressOf(view);
  const tableProps = {
    teamName: (id: string) => name(id),
    withdrawn,
    draws: rules.allowDraws,
    runRate: rules.overs !== null && rules.tiebreakers.includes("netRunRate"),
    bonus: rules.bonus !== null,
    onTeam: follow,
  };
  const tabs: TabItem[] = [];
  if (leagueStages.length > 0) {
    tabs.push({
      id: "standings",
      label: "Standings",
      content: (
        <div className="flex flex-col gap-4">
          <div className="flex justify-end max-sm:order-last">
            <DownloadCsv
              label="Download standings (CSV)"
              filename={`${view.tournament.slug}-standings.csv`}
              build={() => standingsCsv(view)}
            />
          </div>
          <div
            className={`grid items-start gap-6 ${leagueStages.length > 1 ? "xl:grid-cols-2" : ""}`}
          >
            {leagueStages.map((stage) => (
              <StandingsTable
                key={stage.id}
                {...tableProps}
                title={stageTitle(stage, specOf(view, stage))}
                rows={stage.standings ?? []}
                places={placesOf(view, stage)}
                notes={tableNotes(view, stage)}
              />
            ))}
            {leagueStages.map(
              (stage) =>
                stage.overall && (
                  <StandingsTable
                    key={`${stage.id}-overall`}
                    {...tableProps}
                    title={`${specOf(view, stage)?.name}, all groups together`}
                    rows={stage.overall}
                  />
                ),
            )}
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
          <label className="flex items-center gap-2 text-sm font-medium max-sm:w-full">
            Show
            <Select
              value={team?.id ?? ""}
              onChange={(e) => follow(e.target.value)}
              className="min-w-0 sm:w-48"
            >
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
        {team ? (
          <TeamPanel view={view} index={index} teamId={team.id} />
        ) : (
          <FixturesList view={view} index={index} />
        )}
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
        <div className="flex flex-wrap gap-x-10 gap-y-8">
          {knockoutStages.map((stage) => (
            // Stages of one match, such as a qualifier, stand side by side.
            <div
              key={stage.id}
              className={stage.matches.length === 1 ? "w-full sm:w-64" : "w-full"}
            >
              {knockoutStages.length > 1 && (
                <h2 className="font-display mb-4 text-xl font-bold">
                  {stageTitle(stage, specOf(view, stage))}
                </h2>
              )}
              {stage.matches.length === 1 && knockoutStages.length > 1 ? (
                <MatchCard view={view} index={index} match={stage.matches[0]!} />
              ) : (
                <Bracket view={view} index={index} stage={stage} />
              )}
            </div>
          ))}
        </div>
      ),
    });
  }
  tabs.push({ id: "format", label: "Format", content: <FormatTab view={view} /> });
  // Follow the best default (which changes when the tournament starts) until the viewer picks a tab.
  const active =
    picked ??
    (leagueStages.length > 0 ? "standings" : knockoutStages.length > 0 ? "bracket" : "fixtures");

  if (removed) return <Removed />;

  return (
    <>
      <TournamentHeader
        view={view}
        note={<LiveIndicator mode={mode} />}
        actions={<ShareButton slug={view.tournament.slug} />}
      >
        {played.total > 0 && view.tournament.status === "IN_PROGRESS" && (
          <div className="mt-6 max-w-sm">
            <p className="mb-2 text-sm text-soft">
              {played.done} of {played.total} matches played
            </p>
            <Progress done={played.done} of={played.total} />
          </div>
        )}
        {view.championTeamId && <Champion view={view} />}
        {view.groupWinners.length > 0 && (
          <ul className="font-display mt-6 space-y-1 border-l-4 border-gold pl-4 text-xl font-bold text-gold-bright">
            {view.groupWinners.map(({ stageId, teamId }) => {
              const stage = view.stages.find((s) => s.id === stageId);
              return (
                <li key={stageId}>
                  {stage && groupTitle(specOf(view, stage), stage.groupLabel ?? "")}: {name(teamId)}
                </li>
              );
            })}
          </ul>
        )}
      </TournamentHeader>
      <div className="mx-auto max-w-6xl px-4 pb-16">
        <LiveNow view={view} index={index} />
        {team && active !== "fixtures" && (
          <YourTeam view={view} teamId={team.id} onOpen={() => setPicked("fixtures")} />
        )}

        <div className="mt-6">
          {view.stages.length === 0 ? (
            <Upcoming view={view} />
          ) : (
            <Tabs label="Tournament sections" tabs={tabs} active={active} onChange={setPicked} />
          )}
        </div>
      </div>
    </>
  );
}

/** Deductions with their reasons, and teams whose matches a table leaves out. */
function tableNotes(view: PublicView, stage: PublicView["stages"][number]): string[] {
  const rows = new Set(stage.standings?.map((r) => r.teamId));
  return view.teams
    .filter((t) => rows.has(t.id))
    .flatMap((t) => [
      ...t.adjustments
        .filter((a) => a.stage === null || a.stage === stage.specId)
        .map(
          (a) =>
            `${t.name}: ${Math.abs(a.points)} ${Math.abs(a.points) === 1 ? "point" : "points"} ${a.points > 0 ? "added" : "taken away"}. ${a.reason}`,
        ),
      ...(t.voided && stage.type !== "SWISS"
        ? [`${t.name} left the tournament. Its matches do not count in this table.`]
        : []),
    ]);
}

/** The next match of the team this viewer follows, on every tab but its own. */
function YourTeam({
  view,
  teamId,
  onOpen,
}: {
  view: PublicView;
  teamId: string;
  onOpen: () => void;
}) {
  const name = teamNamer(view);
  const { next } = teamStory(view, teamId);
  const opponent = next?.homeTeamId === teamId ? next.awayTeamId : (next?.homeTeamId ?? null);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="lift mt-6 flex w-full items-center justify-between gap-4 rounded-card px-4 py-3.5 text-left text-sm"
    >
      <Crest name={name(teamId)} className="text-lg" />
      <span className="mr-auto min-w-0">
        <span className="block truncate font-bold">{name(teamId)}</span>
        <span className="block text-soft">
          {next === null ? (
            "No more matches for now"
          ) : (
            <>
              {next.status === "LIVE" ? "Playing now" : "Next"} against{" "}
              {opponent ? name(opponent) : "a team still to be decided"}
              {next.status !== "LIVE" && next.scheduledAt && (
                <>
                  , <KickOffTime iso={next.scheduledAt} />
                </>
              )}
            </>
          )}
        </span>
      </span>
      <span className="shrink-0 font-semibold text-accent">All matches</span>
    </button>
  );
}

function Upcoming({ view }: { view: PublicView }) {
  return (
    <section aria-labelledby="teams-heading">
      {view.tournament.signUpOpen && <SignUpForm slug={view.tournament.slug} />}
      <h2 id="teams-heading" className="font-display text-xl font-bold">
        Teams
      </h2>
      <p className="mt-1 text-sm text-muted">
        Fixtures appear once the organizer starts the tournament.
      </p>
      {view.teams.length > 0 && (
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {view.teams.map((t, i) => (
            <li
              key={t.id}
              className="flex animate-rise items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-card"
              style={{ "--i": Math.min(i, 12) } as CSSProperties}
            >
              <Crest name={t.name} className="text-base" />
              <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
              <span className="font-score text-sm text-muted">
                <span className="sr-only">Seed </span>
                {t.seed}
              </span>
            </li>
          ))}
        </ol>
      )}
      {view.teams.length > 1 && (
        <div className="mt-8">
          <h2 className="font-display mb-4 text-xl font-bold">Format</h2>
          <FormatTab view={view} />
        </div>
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
    <span className="text-sm text-soft" data-live-mode={mode}>
      {text}
    </span>
  );
}

/** Matches being played right now, pinned above the tabs. */
function LiveNow({ view, index }: { view: PublicView; index: Map<string, MatchInfo> }) {
  const live = view.stages.flatMap((s) => s.matches).filter((m) => m.status === "LIVE");
  if (live.length === 0) return null;
  return (
    <section
      aria-labelledby="live-now"
      className="mt-6 animate-rise gap-6 rounded-panel border border-live/30 bg-live-soft/60 p-4 sm:grid sm:grid-cols-[auto_minmax(0,1fr)] sm:p-5 dark:bg-live-soft/30"
    >
      <h2
        id="live-now"
        className="font-display mb-3 flex items-center gap-2.5 text-lg font-bold sm:mb-0"
      >
        <span aria-hidden className="size-2.5 animate-live rounded-full bg-live" />
        Live now
      </h2>
      <ul className="grid gap-3 text-lg sm:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))]">
        {live.map((match) => (
          <li key={match.id}>
            <MatchCard view={view} index={index} match={match} />
          </li>
        ))}
      </ul>
    </section>
  );
}
