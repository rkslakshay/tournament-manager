import { tieRuleFor, type StageSpec } from "@/engine/design";
import { overallTable, stageTable } from "@/engine/design-play";
import { computeStandings } from "@/engine/standings";
import { swissStandings } from "@/engine/swiss";
import type { TieRule } from "@/engine/tie";
import type { Match } from "@/engine/types";
import type { PublicStandingRow } from "@/lib/public-view";
import {
  isLeagueStageType,
  standingsConfigOf,
  type TournamentConfig,
} from "@/lib/tournament-config";
import type { StoredStage, TournamentAggregate } from "../repositories/tournament-repository";

/** The design stage a stored stage belongs to, in a custom format. */
export function specOf(
  stage: Pick<StoredStage, "specId">,
  config: TournamentConfig,
): StageSpec | undefined {
  return config.custom?.stages.find((s) => s.id === stage.specId);
}

/** How a match is decided: by one score, unless the format says otherwise. */
export function tieRuleOf(match: Match, stage: StoredStage, config: TournamentConfig): TieRule {
  const spec = specOf(stage, config);
  if (!spec) {
    const rule = config.matchRule ?? { type: "SINGLE" };
    return rule.type === "TWO_LEGS" && stage.type !== "SINGLE_ELIM" ? { type: "SINGLE" } : rule;
  }
  return tieRuleFor(spec, match, Math.max(...stage.matches.map((m) => m.round)));
}

/** The league table of a stage, derived from its results; null for brackets. */
export function standingsOf(
  stage: StoredStage,
  aggregate: TournamentAggregate,
): PublicStandingRow[] | null {
  if (!isLeagueStageType(stage.type)) return null;
  const { teams } = aggregate;
  const { config } = aggregate.tournament;
  const spec = specOf(stage, config);
  if (config.custom && spec) {
    const { context, stages } = playedDesign(aggregate, config.custom);
    return stageTable(spec, { ...stage, specId: spec.id }, context, stages);
  }
  const standings = standingsConfigOf(config);
  if (stage.type === "SWISS")
    return swissStandings(teams, stage.matches, standings, config.swissEnding);
  const members =
    stage.type === "GROUP" ? teams.filter((t) => t.groupLabel === stage.groupLabel) : teams;
  return computeStandings(members, stage.matches, standings);
}

/** One table of all groups, given with the first group of a stage that asks for it. */
export function overallOf(
  stage: StoredStage,
  aggregate: TournamentAggregate,
): PublicStandingRow[] | null {
  const { config } = aggregate.tournament;
  const spec = specOf(stage, config);
  if (!config.custom || !spec?.overallTable || spec.groups < 2) return null;
  if (aggregate.stages.find((s) => s.specId === spec.id)?.id !== stage.id) return null;
  const { context, stages } = playedDesign(aggregate, config.custom);
  return overallTable(spec, context, stages);
}

function playedDesign(
  { tournament, teams, stages }: TournamentAggregate,
  design: NonNullable<TournamentConfig["custom"]>,
) {
  return {
    context: { design, teams, standings: standingsConfigOf(tournament.config) },
    stages: stages.map((s) => ({ ...s, specId: s.specId ?? "" })),
  };
}
