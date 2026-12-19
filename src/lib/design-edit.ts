import type { Design, Entry, StageKind, StageSpec } from "@/engine/design";
import { checkDesign } from "@/engine/design";
import { bracketSize } from "@/engine/seeding";
import { defaultSwissRounds } from "@/engine/swiss";
import { newStage } from "./design-schema";
import type { TournamentConfigInput } from "./tournament-config";

const NAMES: Record<StageKind, string> = {
  LEAGUE: "League",
  SWISS: "Swiss stage",
  KNOCKOUT: "Knockout",
  DOUBLE_ELIM: "Double elimination",
};
const EVERYONE: Entry = { from: "SEEDS", first: 1, last: null };

/**
 * Add a stage at the end, fed by the best of the stage before it.
 *
 * @example
 * addStage(design, "KNOCKOUT", 16); // the group winners and runners-up play a knockout
 */
export function addStage(design: Design, kind: StageKind, teamCount: number): Design {
  const number = Math.max(0, ...design.stages.map((s) => Number(s.id.slice(1)))) + 1;
  const previous = checkDesign(design, teamCount).stages.at(-1);
  const taken = new Set(design.stages.map((s) => s.name));
  let name = NAMES[kind];
  for (let i = 2; taken.has(name); i++) name = `${NAMES[kind]} ${i}`;

  let entries: Entry[] = [EVERYONE];
  let entrants = teamCount;
  if (previous) {
    const size = Math.max(2, Math.min(...previous.groupSizes));
    const grouped = previous.groupSizes.length > 1;
    const last = grouped ? Math.min(2, size) : bracketSize(Math.max(2, Math.ceil(size / 2)));
    entries = [{ from: "PLACES", stage: previous.id, first: 1, last: Math.min(last, size) }];
    entrants = last * previous.groupSizes.length;
  }
  const rounds = Math.max(1, Math.min(defaultSwissRounds(entrants), entrants - 1));
  return {
    ...design,
    stages: [...design.stages, newStage(`s${number}`, { name, kind, entries, rounds })],
  };
}

/**
 * Remove a stage. Stages that took teams from it take its own teams instead.
 *
 * @example
 * removeStage(groupsThenKnockout, "s1"); // a knockout for everyone
 */
export function removeStage(design: Design, id: string): Design {
  const removed = design.stages.find((s) => s.id === id);
  if (!removed) return design;
  let inherited = false;
  const stages = design.stages
    .filter((s) => s.id !== id)
    .map((stage) => {
      const kept = stage.entries.filter((e) => e.from === "SEEDS" || e.stage !== id);
      if (kept.length === stage.entries.length) return stage;
      const entries = inherited ? kept : [...removed.entries, ...kept];
      inherited = true;
      return { ...stage, entries };
    });
  return { ...design, stages };
}

/**
 * Move a stage one place. Where the later of the two is fed by the earlier, they trade places
 * completely, so teams still flow from the first to the second.
 *
 * @example
 * moveStage(groupsThenKnockout, "s2", -1); // a knockout for everyone, then groups
 */
export function moveStage(design: Design, id: string, by: -1 | 1): Design {
  const from = design.stages.findIndex((s) => s.id === id);
  const at = Math.min(from, from + by);
  const [first, second] = [design.stages[at], design.stages[at + 1]];
  if (from < 0 || at < 0 || !first || !second) return design;
  const linked = second.entries.some((e) => e.from !== "SEEDS" && e.stage === first.id);
  const pair: StageSpec[] = linked
    ? [
        { ...second, id: first.id, entries: first.entries },
        { ...first, id: second.id, entries: second.entries },
      ]
    : [second, first];
  return { ...design, stages: design.stages.toSpliced(at, 2, ...pair) };
}

/**
 * The stages of an ordinary format, for the diagram and as a start for a custom one.
 *
 * @example
 * asDesign({ format: "GROUP_KNOCKOUT", groups: 4, advancePerGroup: 2 }, 16).stages.length; // 2
 */
export function asDesign(config: TournamentConfigInput, teamCount: number): Design {
  const tie = config.matchRule ?? { type: "SINGLE" as const };
  const leagueTie = tie.type === "TWO_LEGS" ? ({ type: "SINGLE" } as const) : tie;
  const legs = config.legs ?? 1;
  const entries = [EVERYONE];
  const of = (...stages: StageSpec[]): Design => ({ stages, drawSeed: 1 });
  switch (config.format) {
    case "CUSTOM":
      return config.custom ?? of();
    case "ROUND_ROBIN":
      return of(newStage("s1", { name: "League", kind: "LEAGUE", entries, legs, tie: leagueTie }));
    case "SWISS": {
      const rounds = config.swissRounds ?? defaultSwissRounds(Math.max(2, teamCount));
      return of(newStage("s1", { name: "Swiss", kind: "SWISS", entries, rounds, tie: leagueTie }));
    }
    case "SINGLE_ELIM":
      return of(
        newStage("s1", {
          name: "Knockout",
          kind: "KNOCKOUT",
          entries,
          tie,
          thirdPlaceMatch: config.thirdPlaceMatch ?? false,
        }),
      );
    case "DOUBLE_ELIM":
      return of(
        newStage("s1", {
          name: "Bracket",
          kind: "DOUBLE_ELIM",
          entries,
          tie: leagueTie,
          grandFinalReset: config.grandFinalReset ?? true,
        }),
      );
    case "GROUP_KNOCKOUT":
      return of(
        newStage("s1", {
          name: "Groups",
          kind: "LEAGUE",
          entries,
          legs,
          tie: leagueTie,
          groups: config.groups ?? 2,
        }),
        newStage("s2", {
          name: "Knockout",
          kind: "KNOCKOUT",
          tie,
          thirdPlaceMatch: config.thirdPlaceMatch ?? false,
          entries: [{ from: "PLACES", stage: "s1", first: 1, last: config.advancePerGroup ?? 2 }],
        }),
      );
  }
}
