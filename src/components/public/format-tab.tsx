import { StageFlow } from "@/components/format/stage-flow";
import { StageStory } from "@/components/format/stage-story";
import { asDesign } from "@/lib/design-edit";
import type { PublicView } from "@/lib/public-view";
import { tieText } from "@/lib/stage-flow";
import { SWISS_ORDER, TIEBREAKER_LABELS } from "@/lib/tournament-config";
import { configOf } from "@/lib/view-model";
import { usesLeagueRules, usesSwiss } from "@/lib/wizard";

/** How this tournament works, for players and spectators: its stages and its rules. */
export function FormatTab({ view }: { view: PublicView }) {
  const config = configOf(view);
  const design = asDesign(config, view.teams.length);
  const { pointsForNarrowWin: narrowWin, pointsForNarrowLoss: narrowLoss } = config;
  const drawn = view.stages.length > 0 && design.stages.some((s) => /POTS|RANDOM/.test(s.draw));
  const rules: Array<[string, string]> = [];
  if (config.format !== "CUSTOM")
    rules.push(["Matches", capital(tieText(config.matchRule ?? { type: "SINGLE" }))]);
  if (usesLeagueRules(config.format)) {
    const draw = config.allowDraws === false ? "" : `, ${config.pointsForDraw} for a draw`;
    const narrow =
      narrowWin === undefined
        ? ""
        : `. After overtime, a shoot-out or a deciding set: ${narrowWin} for the winner and ${narrowLoss ?? config.pointsForLoss} for the loser`;
    rules.push([
      "Points",
      `${config.pointsForWin} for a win${draw}, ${config.pointsForLoss} for a loss${narrow}.`,
    ]);
    const swissOnly = design.stages.every((s) => s.kind !== "LEAGUE");
    if (!swissOnly)
      rules.push([
        "Table order",
        `${config.tiebreakers.map((t) => TIEBREAKER_LABELS[t].toLowerCase()).join(", then ")}.`,
      ]);
    if (usesSwiss(config))
      rules.push([swissOnly ? "Table order" : "Swiss table", `${SWISS_ORDER.join(", then ")}.`]);
  }
  if (drawn)
    rules.push([
      "Draw",
      `Made at the start with random seed ${design.drawSeed}. The same seed always gives the same draw.`,
    ]);

  return (
    <div className="space-y-6">
      <StageFlow design={design} teams={view.teams.length} />
      <StageStory design={design} teams={view.teams.length} />
      <dl className="max-w-3xl divide-y divide-slate-200 text-sm dark:divide-slate-800">
        {rules.map(([term, text]) => (
          <div key={term} className="grid gap-x-4 py-2.5 sm:grid-cols-[8rem_1fr]">
            <dt className="text-slate-500 dark:text-slate-400">{term}</dt>
            <dd>{capital(text)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
