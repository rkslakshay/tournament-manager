import type { ChangeEntry, Effects } from "./changes";
import { ordinal } from "./match-labels";
import type { PublicView } from "./public-view";
import { indexMatches, specOf, stageTitle, teamNamer } from "./view-model";

/**
 * What a change led to, one sentence per thing.
 *
 * @example
 * effectLines(view, effects);
 * // ["Group A: Lions from 1st to 2nd, Sharks from 2nd to 1st", "SF 1: Sharks instead of Lions"]
 */
export function effectLines(view: PublicView, effects: Effects): string[] {
  const name = teamNamer(view);
  const index = indexMatches(view);
  const tables = effects.tables.flatMap(({ stageId, moves }) => {
    const stage = view.stages.find((s) => s.id === stageId);
    if (!stage) return [];
    const moved = [...moves]
      .sort((a, b) => a.to - b.to)
      .map((m) => `${name(m.teamId)} from ${ordinal(m.from)} to ${ordinal(m.to)}`);
    return [`${stageTitle(stage, specOf(view, stage))}: ${moved.join(", ")}`];
  });
  const slots = effects.slots.map(({ matchId, from, to }) => {
    const label = index.get(matchId)?.label ?? "A later match";
    return to === null
      ? `${label}: ${name(from)} no longer, the place is open again`
      : `${label}: ${name(to)} instead of ${name(from)}`;
  });
  const { removed, champion } = effects;
  return [
    ...tables,
    ...slots,
    ...(removed > 0
      ? [`${removed} ${removed === 1 ? "match" : "matches"} of later rounds paired again`]
      : []),
    ...(champion
      ? [
          champion.to === null
            ? `${name(champion.from)} is no longer the champion`
            : `Champion: ${name(champion.to)}${champion.from ? ` instead of ${name(champion.from)}` : ""}`,
        ]
      : []),
  ];
}

/**
 * What was changed, in one sentence.
 *
 * @example
 * changeTitle(view, entry); // "Corrected Lions vs Sharks from 2–1 to 1–1"
 */
export function changeTitle(view: PublicView, { kind, teamId, detail }: ChangeEntry): string {
  const name = teamNamer(view);
  const score = (r: typeof detail.before) =>
    !r || r.homeScore === null
      ? "no result"
      : r.decidedBy === "NO_RESULT"
        ? "no result"
        : `${r.homeScore}–${r.awayScore}${
            r.decidedBy === "WALKOVER" ? ` (walkover for ${name(r.winnerTeamId)})` : ""
          }`;
  const match = `${name(detail.homeTeamId ?? null)} vs ${name(detail.awayTeamId ?? null)}`;
  switch (kind) {
    case "RESULT":
      return `${match}: ${score(detail.after)}`;
    case "CORRECTION":
      return `Corrected ${match} from ${score(detail.before)} to ${score(detail.after)}`;
    case "CLEARED":
      return `Cleared ${match}, it was ${score(detail.before)}`;
    case "WITHDRAWN":
      return detail.voided
        ? `${name(teamId)} withdrew, and its results do not count`
        : `${name(teamId)} withdrew`;
    case "REINSTATED":
      return `${name(teamId)} is back in`;
    case "POINTS":
      return detail.points
        ? `${name(teamId)}: ${detail.points > 0 ? "+" : "−"}${Math.abs(detail.points)} points${detail.reason ? ` (${detail.reason})` : ""}`
        : `${name(teamId)}: no points added or taken away any more`;
  }
}
