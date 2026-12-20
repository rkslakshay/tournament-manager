import { ShareButton } from "@/components/share-button";
import type { PublicView } from "@/lib/public-view";
import { teamStory } from "@/lib/team-story";
import { specOf, stageTitle, type MatchInfo } from "@/lib/view-model";
import { ordinal } from "@/lib/match-labels";
import { MatchCard } from "./match-card";

const LETTERS = { W: "Won", D: "Drawn", L: "Lost" } as const;

/** Everything a player or a fan of one team wants to know, next match first. */
export function TeamPanel({
  view,
  index,
  teamId,
}: {
  view: PublicView;
  index: Map<string, MatchInfo>;
  teamId: string;
}) {
  const team = view.teams.find((t) => t.id === teamId);
  if (!team) return null;
  const { next, later, played, places, form, record } = teamStory(view, teamId);
  return (
    <section aria-labelledby="team-name" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="team-name" className="text-2xl font-bold">
            {team.name}
          </h2>
          <ul className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {team.withdrawn && <li>Withdrawn from the tournament</li>}
            {places.map(({ stage, rank, of, points }) => (
              <li key={stage.id}>
                {ordinal(rank)} of {of} in {stageTitle(stage, specOf(view, stage))}, {points}{" "}
                {points === 1 ? "point" : "points"}
              </li>
            ))}
            {played.length > 0 && <li>{record}</li>}
          </ul>
          {form.length > 0 && (
            <ul aria-label="Latest results, newest last" className="mt-2 flex gap-1">
              {form.map((letter, i) => (
                <li
                  key={i}
                  className={`flex size-7 items-center justify-center rounded text-xs font-bold ${
                    letter === "W"
                      ? "bg-accent-700 text-white"
                      : letter === "L"
                        ? "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100"
                        : "border border-slate-400 dark:border-slate-500"
                  }`}
                >
                  <abbr title={LETTERS[letter]} className="no-underline">
                    {letter}
                  </abbr>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ShareButton slug={view.tournament.slug} team={teamId} label="Copy link to this team" />
      </div>

      {next && (
        <div>
          <h3 className="mb-2 font-semibold">
            {next.status === "LIVE" ? "Playing now" : "Next match"}
          </h3>
          <div className="text-lg sm:max-w-md">
            <MatchCard view={view} index={index} match={next} />
          </div>
        </div>
      )}
      <Matches title="After that" matches={later} view={view} index={index} />
      <Matches title="Played" matches={played} view={view} index={index} />
      {!next && played.length === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">No matches yet.</p>
      )}
    </section>
  );
}

function Matches({
  title,
  matches,
  view,
  index,
}: {
  title: string;
  matches: MatchInfo["match"][];
  view: PublicView;
  index: Map<string, MatchInfo>;
}) {
  if (matches.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {matches.map((match) => (
          <li key={match.id}>
            <MatchCard view={view} index={index} match={match} />
          </li>
        ))}
      </ul>
    </div>
  );
}
