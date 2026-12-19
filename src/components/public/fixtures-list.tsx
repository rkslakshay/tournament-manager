import type { PublicView } from "@/lib/public-view";
import { roundsOf, specOf, stageTitle, type MatchInfo } from "@/lib/view-model";
import { MatchCard } from "./match-card";

/**
 * Matches grouped by stage and round, optionally only those of one team. Headings never skip a
 * level.
 */
export function FixturesList({
  view,
  index,
  teamId = "",
}: {
  view: PublicView;
  index: Map<string, MatchInfo>;
  teamId?: string;
}) {
  if (view.stages.length === 0) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Fixtures appear once the organizer starts the tournament.
      </p>
    );
  }
  const stages = view.stages
    .map((stage) => ({
      stage,
      rounds: roundsOf(view, stage)
        .map((round) => ({
          ...round,
          matches: round.matches.filter(
            (m) => teamId === "" || m.homeTeamId === teamId || m.awayTeamId === teamId,
          ),
        }))
        .filter((round) => round.matches.length > 0),
    }))
    .filter(({ rounds }) => rounds.length > 0);
  const multiStage = view.stages.length > 1;
  return (
    <div className="space-y-8">
      {stages.map(({ stage, rounds }) => (
        <section key={stage.id} aria-label={stageTitle(stage, specOf(view, stage))}>
          {multiStage && (
            <h2 className="mb-3 text-lg font-bold">{stageTitle(stage, specOf(view, stage))}</h2>
          )}
          <div className="space-y-5">
            {rounds.map((round) => (
              <div key={round.key}>
                <RoundHeading level={multiStage ? 3 : 2}>{round.title}</RoundHeading>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {round.matches.map((match) => (
                    <li key={match.id}>
                      <MatchCard view={view} index={index} match={match} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function RoundHeading({ level, children }: { level: 2 | 3; children: string }) {
  const Tag = level === 2 ? "h2" : "h3";
  return (
    <Tag className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      {children}
    </Tag>
  );
}
