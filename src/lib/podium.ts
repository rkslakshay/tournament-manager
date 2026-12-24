import type { TeamId } from "@/engine/types";
import type { PublicMatch, PublicView } from "./public-view";

const loserOf = (m: PublicMatch | undefined): TeamId | null =>
  !m?.winnerTeamId ? null : m.winnerTeamId === m.homeTeamId ? m.awayTeamId : m.homeTeamId;

/**
 * First, second and third of a decided tournament, as far as they are known: a cup without a match
 * for third place has two. Empty while there is no champion.
 *
 * @example
 * podiumOf(view); // ["team-a", "team-b"]
 */
export function podiumOf(view: Pick<PublicView, "championTeamId" | "stages">): TeamId[] {
  const { championTeamId: champion } = view;
  const last = [...view.stages].sort((a, b) => b.order - a.order)[0];
  if (!champion || !last) return [];
  const finish = (...places: Array<TeamId | null | undefined>) => {
    const known = places.findIndex((id) => !id);
    return places.slice(0, known === -1 ? undefined : known) as TeamId[];
  };
  if (last.standings) return last.standings.slice(0, 3).map((r) => r.teamId);
  const latest = (matches: PublicMatch[]) => matches.sort((a, b) => b.round - a.round)[0];
  if (last.type === "DOUBLE_ELIM") {
    const side = (name: "GRAND_FINAL" | "LOSERS") =>
      latest(last.matches.filter((m) => m.bracket === name && m.homeTeamId && m.awayTeamId));
    return finish(champion, loserOf(side("GRAND_FINAL")), loserOf(side("LOSERS")));
  }
  const round = Math.max(...last.matches.map((m) => m.round));
  const at = (position: number) =>
    last.matches.find((m) => m.round === round && m.position === position);
  return finish(champion, loserOf(at(1)), at(2)?.winnerTeamId);
}
